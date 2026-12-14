import type { CookieOptions, Response } from 'express';
import { z } from 'zod';

import type { AuthRequest } from '../middleware/auth.js';
import { readCookie } from '../middleware/auth.js';
import type { AuthService } from '../services/auth-service.js';
import { AUTH_COOKIE_NAME, loginRequestSchema, signupRequestSchema } from '../shared/index.js';
import { validatedController } from './validated-controller.js';

const SESSION_COOKIE_MS = 7 * 24 * 60 * 60 * 1000;

export function createAuthController(auth: AuthService, secureCookies: boolean) {
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: secureCookies ? 'none' : 'lax',
    secure: secureCookies,
    path: '/',
  };

  return {
    signup: validatedController(
      z.object({ body: signupRequestSchema }),
      async (input, _req, res) => {
        const { user, token } = await auth.signup(input.body);
        res.cookie(AUTH_COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_COOKIE_MS });
        res.status(201).json({ data: user });
      },
    ),
    login: validatedController(z.object({ body: loginRequestSchema }), async (input, _req, res) => {
      const { user, token } = await auth.login(input.body);
      res.cookie(AUTH_COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_COOKIE_MS });
      res.json({ data: user });
    }),
    logout: async (req: AuthRequest, res: Response) => {
      const token = readCookie(req, AUTH_COOKIE_NAME);
      if (token) await auth.logout(token);
      res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
      res.status(204).end();
    },
    me: (req: AuthRequest, res: Response) => {
      res.json({ data: req.auth ?? null });
    },
  };
}
