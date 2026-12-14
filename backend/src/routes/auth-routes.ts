import { Router } from 'express';

import { createAuthController } from '../controllers/auth-controller.js';
import type { AuthService } from '../services/auth-service.js';

export function createAuthRouter(auth: AuthService, secureCookies: boolean) {
  const router = Router();
  const controller = createAuthController(auth, secureCookies);
  router.post('/signup', ...controller.signup);
  router.post('/login', ...controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', controller.me);
  return router;
}
