import { readdir, readFile } from 'node:fs/promises';

import { parse } from 'dotenv';
import { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from './app.js';
import { parseEnv } from './config/env.js';
import { createRuntime, type Runtime } from './config/runtime.js';
import {
  agentRunResponseSchema,
  changesResponseSchema,
  onboardingResultSchema,
  trackedPagesResponseSchema,
} from './shared/index.js';

const apiEnv = parse(await readFile(new URL('../.env', import.meta.url), 'utf8').catch(() => ''));
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? apiEnv.TEST_DATABASE_URL;
const configuredDatabaseUrl = process.env.DATABASE_URL ?? apiEnv.DATABASE_URL;
const hasTestDatabase =
  testDatabaseUrl !== undefined &&
  testDatabaseUrl !== '' &&
  testDatabaseUrl !== configuredDatabaseUrl &&
  /^postgres(ql)?:\/\//.test(testDatabaseUrl);
const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

if (testDatabaseUrl && !hasTestDatabase) {
  console.warn(
    'Skipping mock backend workflows: TEST_DATABASE_URL must be a PostgreSQL URL that differs from DATABASE_URL',
  );
}

describeWithDatabase('mock backend workflows', { timeout: 60_000 }, () => {
  let runtime: Runtime;
  let app: ReturnType<typeof createApp>;
  beforeAll(async () => {
    const migrationsDir = new URL('../prisma/migrations/', import.meta.url);
    const migrationNames = (await readdir(migrationsDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && /^\d/.test(entry.name))
      .map((entry) => entry.name)
      .sort();
    const migrations = await Promise.all(
      migrationNames.map((name) =>
        readFile(new URL(`${name}/migration.sql`, migrationsDir), 'utf8'),
      ),
    );
    const client = new Client({ connectionString: testDatabaseUrl });
    await client.connect();
    try {
      await client.query('DROP SCHEMA IF EXISTS public CASCADE');
      await client.query('CREATE SCHEMA public');
      for (const migration of migrations) await client.query(migration);
    } finally {
      await client.end();
    }
    const config = parseEnv({
      DATABASE_URL: testDatabaseUrl,
      LOG_LEVEL: 'silent',
      MOCK_CONTEXT: 'true',
      MOCK_LLM: 'true',
      DEMO_MODE: 'true',
    });
    runtime = createRuntime(config);
    await runtime.start();
    app = createApp(config, runtime);
  }, 120_000);
  afterAll(async () => {
    if (runtime) await runtime.close();
  });

  async function completed(id: string) {
    let run = await runtime.intelligence.run(id);
    for (
      let attempt = 0;
      attempt < 200 && ['queued', 'running'].includes(run.status);
      attempt += 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      run = await runtime.intelligence.run(id);
    }
    expect(run.status, run.error ?? 'run should finish').toBe('completed');
    return run;
  }

  it('simulates a significant change, stores strategy, emits a trace, and answers from history', async () => {
    const response = await request(app).post('/demo/simulate-change').send({}).expect(202);
    const queued = agentRunResponseSchema.parse(response.body).data;
    await completed(queued.id);
    const events = await runtime.repositories.events.after(0, queued.id);
    expect(
      events.filter((item) => item.event.type === 'node.started').map((item) => item.event.node),
    ).toEqual(['fetchSnapshot', 'diff', 'classify', 'research', 'strategize', 'notify']);
    const changes = changesResponseSchema.parse(
      (await request(app).get('/changes').expect(200)).body,
    ).data;
    expect(changes.find((change) => change.agentRunId === queued.id)).toMatchObject({
      classification: 'significant',
      recommendation: expect.any(String),
    });
    const chat = await request(app)
      .post('/chat')
      .send({ message: 'What has Orbitly changed this month?' })
      .expect(200);
    expect(chat.body.answer).toContain('Orbitly');
    expect(chat.body.answer).toContain('https://orbitly.example/pricing');
    const usage = await runtime.repositories.usage.summary();
    expect(usage.creditsUsed).toBe(0);
    expect(usage.unknownCreditCalls).toBe(0);
  });

  it('records unchanged checks without research or strategy', async () => {
    const pages = trackedPagesResponseSchema.parse(
      (await request(app).get('/tracked-pages').expect(200)).body,
    ).data;
    const page = pages.find((item) => item.kind === 'careers')!;
    const response = await request(app)
      .post('/changes/check-now')
      .send({ pageId: page.id })
      .expect(202);
    const queued = agentRunResponseSchema.parse(response.body).data;
    await completed(queued.id);
    const events = await runtime.repositories.events.after(0, queued.id);
    expect(
      events.filter((item) => item.event.type === 'node.started').map((item) => item.event.node),
    ).toEqual(['fetchSnapshot', 'diff', 'classify', 'record']);
  });

  it('deduplicates webhook retries using a persisted external event ID', async () => {
    const page = (await runtime.repositories.pages.list())[0]!;
    const body = {
      event: 'change.detected',
      id: 'evt_integration',
      created_at: new Date().toISOString(),
      data: { change: { monitor_id: page.monitorId, url: page.url } },
    };
    const first = await request(app).post('/webhooks/context').send(body).expect(202);
    const second = await request(app).post('/webhooks/context').send(body).expect(202);
    expect(second.body.data).toEqual({ runId: first.body.data.runId, duplicate: true });
    await completed(first.body.data.runId);
  });

  it('onboards three to five sourced competitors and stores their key pages', async () => {
    const response = await request(app)
      .post('/onboarding/start')
      .send({ websiteUrl: 'https://acme.example' })
      .expect(202);
    const run = await completed(agentRunResponseSchema.parse(response.body).data.id);
    expect(run.result).toHaveProperty('company.websiteUrl', 'https://acme.example');
    const company = (await runtime.repositories.companies.list()).find(
      (item) => item.websiteUrl === 'https://acme.example',
    )!;
    const competitors = await runtime.repositories.competitors.list(company.id);
    expect(competitors.length).toBeGreaterThanOrEqual(3);
    expect(competitors.length).toBeLessThanOrEqual(5);
    expect(await runtime.repositories.pages.list(competitors[0]!.id)).toHaveLength(3);
  });
  it('discovers suggestions without tracking, then tracks only confirmed competitors', async () => {
    const response = await request(app)
      .post('/onboarding/start')
      .send({ websiteUrl: 'https://confirm.example', discoverOnly: true })
      .expect(202);
    const run = await completed(agentRunResponseSchema.parse(response.body).data.id);
    const result = onboardingResultSchema.parse(run.result);
    expect(await runtime.repositories.competitors.list(result.company.id)).toHaveLength(0);
    await request(app)
      .post('/onboarding/confirm')
      .send({ runId: run.id, websiteUrls: ['https://invented.example'] })
      .expect(400);
    const selected = result.suggestions[0]!;
    const confirmed = await request(app)
      .post('/onboarding/confirm')
      .send({ runId: run.id, websiteUrls: [selected.websiteUrl] })
      .expect(202);
    await completed(agentRunResponseSchema.parse(confirmed.body).data.id);
    const competitors = await runtime.repositories.competitors.list(result.company.id);
    expect(competitors).toHaveLength(1);
    expect(competitors[0]).toMatchObject({
      websiteUrl: selected.websiteUrl,
      brand: expect.objectContaining({ logos: expect.any(Array) }),
    });
    expect(await runtime.repositories.pages.list(competitors[0]!.id)).toHaveLength(3);
  });
  it('streams grounded chat output and a completion envelope', async () => {
    const result = await request(app)
      .post('/chat')
      .set('Accept', 'text/event-stream')
      .send({ message: 'What has changed this month?' })
      .expect(200);
    expect(result.headers['content-type']).toContain('text/event-stream');
    expect(result.text).toContain('"type":"delta"');
    expect(result.text).toContain('"type":"done"');
    expect(result.text).toContain('Orbitly');
    const seeded = await request(app).post('/demo/seed-history').send({}).expect(200);
    expect(seeded.body.companyId).toBeTruthy();
  });
});
