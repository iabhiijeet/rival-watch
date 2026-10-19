import { createHmac } from 'node:crypto';

import type { AgentRun, TrackedPage } from '@rivalwatch/shared';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { parseEnv } from '../config/env.js';
import { errorHandler } from '../middleware/error-handler.js';
import { requestId } from '../middleware/request-id.js';
import { WebhookService } from '../services/webhook-service.js';
import { createWebhookController } from './webhook-controller.js';

const pageId = '30000000-0000-4000-8000-000000000001';
const runId = '40000000-0000-4000-8000-000000000001';
const time = new Date().toISOString();
const page: TrackedPage = {
  id: pageId,
  competitorId: '20000000-0000-4000-8000-000000000001',
  url: 'https://orbitly.example/pricing',
  kind: 'pricing',
  enabled: true,
  monitorId: 'mon_test',
  createdAt: time,
  updatedAt: time,
};
const run: AgentRun = {
  id: runId,
  kind: 'analysis',
  status: 'queued',
  companyId: null,
  pageId,
  result: null,
  error: null,
  createdAt: time,
  startedAt: null,
  completedAt: null,
};
const payload = {
  event: 'change.detected',
  id: 'evt_test',
  created_at: time,
  data: { change: { monitor_id: 'mon_test', url: page.url } },
};
const raw = JSON.stringify(payload, null, 2);
const secret = 'test-signing-secret';

function setup(signed = true) {
  const enqueue = vi.fn(async () => ({ run, duplicate: false }));
  const service = new WebhookService(
    parseEnv(signed ? { CONTEXT_WEBHOOK_SECRET: secret } : {}),
    {
      get: vi.fn(async () => page),
      signingSecret: vi.fn(async () => null),
      findByMonitor: vi.fn(async () => page),
    },
    { enqueue },
  );
  const app = express();
  app.use(requestId);
  app.post(
    '/webhooks/context',
    express.raw({ type: 'application/json' }),
    ...createWebhookController(service),
  );
  app.use(express.json());
  app.use(errorHandler);
  return { app, enqueue };
}

function signature(body: string) {
  const timestamp = String(Math.floor(Date.now() / 1_000));
  return `t=${timestamp},v1=${createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest('hex')}`;
}

describe('POST /webhooks/context', () => {
  it('verifies the raw payload and persists a queued job before acknowledging', async () => {
    const { app, enqueue } = setup();
    const response = await request(app)
      .post('/webhooks/context')
      .set('Content-Type', 'application/json')
      .set('X-Context-Signature', signature(raw))
      .set('X-Context-Id', payload.id)
      .send(raw)
      .expect(202);
    expect(enqueue).toHaveBeenCalledExactlyOnceWith({ kind: 'analysis', pageId }, payload.id);
    expect(response.body.data).toEqual({ runId, duplicate: false });
  });

  it('rejects an invalid signature without enqueuing work', async () => {
    const { app, enqueue } = setup();
    await request(app)
      .post('/webhooks/context')
      .set('Content-Type', 'application/json')
      .set('X-Context-Signature', signature(`${raw} `))
      .send(raw)
      .expect(401);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('requires a signature whenever a signing secret is configured', async () => {
    const { app } = setup();
    await request(app)
      .post('/webhooks/context')
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(401);
  });

  it('accepts unsigned mock deliveries, but rejects inconsistent event IDs', async () => {
    const { app, enqueue } = setup(false);
    await request(app)
      .post('/webhooks/context')
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(202);
    await request(app)
      .post('/webhooks/context')
      .set('Content-Type', 'application/json')
      .set('X-Context-Id', 'different')
      .send(raw)
      .expect(400);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed payloads instead of starting a graph', async () => {
    const { app, enqueue } = setup(false);
    await request(app)
      .post('/webhooks/context')
      .set('Content-Type', 'application/json')
      .send('{bad')
      .expect(400);
    await request(app).post('/webhooks/context').send({ event: 'unexpected' }).expect(400);
    expect(enqueue).not.toHaveBeenCalled();
  });
});
