import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { parseEnv } from '../config/env.js';
import { createRuntime } from '../config/runtime.js';
import type { AuthService } from '../services/auth-service.js';
import { AUTH_COOKIE_NAME, type AuthUser } from '../shared/index.js';

const config = parseEnv({
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  CORS_ORIGINS: 'http://localhost:3000',
});
const runtime = createRuntime(config);
const user: AuthUser = {
  id: '1c8e9e1a-96ef-4320-8fc5-4db821121001',
  email: 'founder@example.com',
  name: 'Test Founder',
  createdAt: '2026-12-15T00:00:00.000Z',
};
Object.assign(runtime, {
  auth: {
    verifySession: async (token: string) => (token === 'test-session' ? { token, user } : null),
  } as unknown as AuthService,
});
const app = createApp(config, runtime);
const signedIn = (req: request.Test) => req.set('Cookie', `${AUTH_COOKIE_NAME}=test-session`);
afterAll(() => runtime.close());

describe('new feature routes', () => {
  it('requires a session before validation', async () => {
    const response = await request(app).post('/alert-rules').send({ name: '' }).expect(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed alert rules before touching the database', async () => {
    const response = await signedIn(request(app).post('/alert-rules').send({ name: '' })).expect(
      400,
    );
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unsupported schedule intervals', async () => {
    const response = await signedIn(
      request(app)
        .post('/schedules')
        .send({ pageId: '11111111-1111-4111-8111-111111111111', intervalMinutes: 5 }),
    ).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('validates notification and insight query parameters', async () => {
    await signedIn(request(app).get('/notifications?unreadOnly=maybe')).expect(400);
    await signedIn(request(app).get('/insights?days=0')).expect(400);
  });

  it('bounds competitor batch limits before running discovery', async () => {
    await signedIn(request(app).post('/shark-tank/competitors/run').send({ limit: 0 })).expect(400);
    await signedIn(request(app).post('/shark-tank/competitors/run').send({ limit: 101 })).expect(
      400,
    );
    await signedIn(request(app).post('/shark-tank/competitors/run').send({ force: 'yes' })).expect(
      400,
    );
  });
});
