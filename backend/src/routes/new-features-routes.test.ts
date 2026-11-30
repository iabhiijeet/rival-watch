import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { parseEnv } from '../config/env.js';
import { createRuntime } from '../config/runtime.js';

const config = parseEnv({
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  CORS_ORIGINS: 'http://localhost:3000',
});
const runtime = createRuntime(config);
const app = createApp(config, runtime);
afterAll(() => runtime.close());

describe('new feature routes', () => {
  it('rejects malformed alert rules before touching the database', async () => {
    const response = await request(app).post('/alert-rules').send({ name: '' }).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unsupported schedule intervals', async () => {
    const response = await request(app)
      .post('/schedules')
      .send({ pageId: '11111111-1111-4111-8111-111111111111', intervalMinutes: 5 })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('validates notification and insight query parameters', async () => {
    await request(app).get('/notifications?unreadOnly=maybe').expect(400);
    await request(app).get('/insights?days=0').expect(400);
  });

  it('bounds competitor batch limits before running discovery', async () => {
    await request(app).post('/shark-tank/competitors/run').send({ limit: 0 }).expect(400);
    await request(app).post('/shark-tank/competitors/run').send({ limit: 101 }).expect(400);
    await request(app).post('/shark-tank/competitors/run').send({ force: 'yes' }).expect(400);
  });
});
