import 'dotenv/config';

import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { parseEnv } from '../src/config/env.js';
import { createRuntime } from '../src/config/runtime.js';

// One live capture through the real worker, repositories, usage log, cache, and event bus.
// A separate PostgreSQL database keeps this paid-provider check out of the zero-credit demo.
const databaseUrl = process.env.LIVE_DATABASE_URL;
if (!databaseUrl || !/^postgres(ql)?:\/\//.test(databaseUrl)) {
  throw new Error('LIVE_DATABASE_URL must be a separate PostgreSQL database URL');
}
const prismaCli = join(
  dirname(createRequire(import.meta.url).resolve('prisma/package.json')),
  'build/index.js',
);
execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
  env: { ...process.env, DATABASE_URL: databaseUrl },
  stdio: 'inherit',
});
const config = parseEnv({
  ...process.env,
  DATABASE_URL: databaseUrl,
  DEMO_MODE: 'false',
  MOCK_CONTEXT: 'false',
  MOCK_LLM: 'true',
});
const runtime = createRuntime(config);
try {
  await runtime.start();
  const company = await runtime.repositories.companies.upsert({
    name: 'Live verification workspace',
    websiteUrl: 'https://rivalwatch.example',
    description: 'Live integration verification',
    brand: null,
  });
  const competitor = await runtime.repositories.competitors.upsert({
    companyId: company.id,
    name: 'Linear',
    websiteUrl: 'https://linear.app',
    description: 'Product development and issue tracking.',
  });
  const page = await runtime.intelligence.createPage({
    competitorId: competitor.id,
    url: 'https://linear.app/pricing',
    kind: 'pricing',
    enabled: true,
    createMonitor: false,
  });
  const run = await runtime.intelligence.checkNow(page.id);
  let status = await runtime.intelligence.run(run.id);
  for (
    let attempt = 0;
    attempt < 900 && ['queued', 'running'].includes(status.status);
    attempt += 1
  ) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    status = await runtime.intelligence.run(run.id);
  }
  if (status.status !== 'completed')
    throw new Error('Live capture did not complete; inspect local usage and events.');
  const events = await runtime.repositories.events.after(0, run.id);
  const snapshot = await runtime.repositories.snapshots.latest(page.id);
  const usage = await runtime.repositories.usage.summary();
  console.info(
    JSON.stringify({
      provider: 'Context.dev (live)',
      reasoning: 'deterministic mock; no LLM credentials required for this verification',
      runId: run.id,
      status: status.status,
      snapshotCharacters: snapshot?.content.length,
      nodes: events
        .filter((event) => event.event.type === 'node.started')
        .map((event) => event.event.node),
      creditsUsed: usage.creditsUsed,
      unknownCreditCalls: usage.unknownCreditCalls,
    }),
  );
} catch {
  console.error(
    'Live Context.dev verification failed. The key was not printed. Inspect the recorded usage and agent events for the failed operation.',
  );
  process.exitCode = 1;
} finally {
  await runtime.close();
}
