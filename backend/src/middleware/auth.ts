import type { Request, RequestHandler } from 'express';

import type { AuthService } from '../services/auth-service.js';
import { AUTH_COOKIE_NAME, type AuthUser } from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

export type AuthRequest = Request & {
  auth?: AuthUser | null;
  sessionToken?: string | null;
};

export function readCookie(req: Request, name: string) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

/** Resolves an optional session so public routes can tailor their response. */
export function optionalAuth(auth: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const request = req as AuthRequest;
    request.auth = null;
    request.sessionToken = null;
    const token = readCookie(req, AUTH_COOKIE_NAME);
    if (token) {
      const session = await auth.verifySession(token);
      if (session) {
        request.auth = session.user;
        request.sessionToken = session.token;
      }
    }
    next();
  };
}

export function requireAuth(): RequestHandler {
  return (req, _res, next) => {
    if (!(req as AuthRequest).auth) {
      next(new AppError('Sign in to continue', 401, 'UNAUTHORIZED'));
      return;
    }
    next();
  };
}
