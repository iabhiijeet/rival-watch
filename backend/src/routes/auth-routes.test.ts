import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { createApp } from '../app.js';
import { parseEnv } from '../config/env.js';
import { createRuntime } from '../config/runtime.js';
import type { AuthService } from '../services/auth-service.js';
import { AUTH_COOKIE_NAME, type AuthUser } from '../shared/index.js';

const user: AuthUser = {
  id: '1c8e9e1a-96ef-4320-8fc5-4db821121001',
  email: 'founder@example.com',
  name: 'Test Founder',
  createdAt: '2026-12-15T00:00:00.000Z',
};
const login = vi.fn(async () => ({ user, token: 'good-session' }));
const signup = vi.fn(async () => ({ user, token: 'good-session' }));
const logout = vi.fn(async () => undefined);
const verifySession = vi.fn(async (token: string) =>
  token === 'good-session' ? { token, user } : null,
);

const config = parseEnv({
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  CORS_ORIGINS: 'http://localhost:3000',
});
const runtime = createRuntime(config);
Object.assign(runtime, {
  auth: { login, logout, signup, verifySession } as unknown as AuthService,
});
const app = createApp(config, runtime);
afterAll(() => runtime.close());

describe('auth routes', () => {
  it('reports guests without a session', async () => {
    const response = await request(app).get('/auth/me').expect(200);
    expect(response.body).toEqual({ data: null });
  });

  it('reports the current user for a valid session cookie', async () => {
    const response = await request(app)
      .get('/auth/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=good-session`)
      .expect(200);
    expect(response.body).toEqual({ data: user });
  });

  it('sets an HTTP-only session cookie on login and signup', async () => {
    const loginResponse = await request(app)
      .post('/auth/login')
      .send({ email: user.email, password: 'password123' })
      .expect(200);
    expect(loginResponse.body).toEqual({ data: user });
    const loginCookies = loginResponse.headers['set-cookie'] ?? [];
    expect(loginCookies[0] ?? '').toContain(`${AUTH_COOKIE_NAME}=good-session`);
    expect(loginCookies[0] ?? '').toContain('HttpOnly');

    const signupResponse = await request(app)
      .post('/auth/signup')
      .send({ name: user.name, email: user.email, password: 'password123' })
      .expect(201);
    expect(signupResponse.body).toEqual({ data: user });
    const signupCookies = signupResponse.headers['set-cookie'] ?? [];
    expect(signupCookies[0] ?? '').toContain(`${AUTH_COOKIE_NAME}=good-session`);
    expect(login).toHaveBeenCalledWith({ email: user.email, password: 'password123' });
    expect(signup).toHaveBeenCalledWith({
      name: user.name,
      email: user.email,
      password: 'password123',
    });
  });

  it('validates credentials without revealing account details', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'not-an-email', password: 'x' })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs out and clears the session cookie', async () => {
    const response = await request(app)
      .post('/auth/logout')
      .set('Cookie', `${AUTH_COOKIE_NAME}=good-session`)
      .expect(204);
    expect(logout).toHaveBeenCalledWith('good-session');
    const cookies = response.headers['set-cookie'] ?? [];
    expect(cookies[0] ?? '').toContain(`${AUTH_COOKIE_NAME}=`);
  });

  it('keeps internal routes closed to guests', async () => {
    const response = await request(app).get('/companies').expect(401);
    expect(response.body.error).toMatchObject({ code: 'UNAUTHORIZED' });
  });
});
