import { healthResponseSchema } from '@rivalwatch/shared';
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

describe('GET /health', () => {
  it('returns the shared health contract, a request ID, and security/CORS headers', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:3000')
      .expect('Content-Type', /json/)
      .expect(200);

    const health = healthResponseSchema.parse(response.body);
    expect(health.status).toBe('ok');
    expect(health.service).toBe('rivalwatch-api');
    expect(response.headers['x-request-id']).toMatch(/^[\da-f-]{36}$/i);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('preserves a valid correlation ID', async () => {
    const requestId = 'd2fa7300-3550-4510-a23d-7ed89df6da42';
    await request(app)
      .get('/health')
      .set('x-request-id', requestId)
      .expect('x-request-id', requestId);
  });

  it('does not allow an origin outside the configured CORS list', async () => {
    const response = await request(app).get('/health').set('Origin', 'https://untrusted.example');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('HTTP error boundary', () => {
  it('returns a structured 404 with the same request ID as its header', async () => {
    const response = await request(app).get('/missing').expect(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
        requestId: response.headers['x-request-id'],
      },
    });
  });

  it('returns a safe error for malformed JSON', async () => {
    const response = await request(app)
      .post('/missing')
      .set('Content-Type', 'application/json')
      .send('{invalid')
      .expect(400);

    expect(response.body.error).toMatchObject({
      code: 'INVALID_JSON',
      message: 'Request body must be valid JSON',
      requestId: response.headers['x-request-id'],
    });
    expect(response.body.error).not.toHaveProperty('stack');
  });
});
