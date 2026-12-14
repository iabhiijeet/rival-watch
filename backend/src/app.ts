import { join } from 'node:path';

import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import { apiDirectory } from './config/database.js';
import { type ApiConfig, env } from './config/env.js';
import { logger } from './config/logger.js';
import { createRuntime, type Runtime } from './config/runtime.js';
import { createWebhookController } from './controllers/webhook-controller.js';
import { screenshotDirectory } from './integrations/context-dev/screenshot-storage.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error-handler.js';
import { requestId } from './middleware/request-id.js';
import { createAuthRouter } from './routes/auth-routes.js';
import { createHealthRouter } from './routes/health-routes.js';
import { createIntelligenceRouter } from './routes/intelligence-routes.js';
import { AppError } from './utils/app-error.js';

export function createApp(config: ApiConfig = env, runtime: Runtime = createRuntime(config)) {
  const app = express();
  app.locals.runtime = runtime;
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => String(res.getHeader('x-request-id')),
      serializers: {
        // URLs and query strings may contain credentials; log only the method and ID.
        req: (req) => ({ id: req.id, method: req.method }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      // The dashboard polls several endpoints every 15s. Keep successful requests
      // out of the info stream so startup and failures stay readable.
      customLogLevel: (_req, res, error) =>
        error || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'debug',
    }),
  );
  app.use(helmet());
  app.use(
    cors({
      origin: config.CORS_ORIGINS,
      credentials: true,
      exposedHeaders: ['x-request-id'],
    }),
  );
  // Raw bytes must reach signature verification before a JSON parser can alter them.
  app.post(
    '/webhooks/context',
    express.raw({ type: 'application/json', limit: '1mb' }),
    ...createWebhookController(runtime.webhooks),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(
    '/screenshots',
    (_req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      next();
    },
    express.static(join(apiDirectory, 'public')),
    express.static(screenshotDirectory),
  );
  app.use(optionalAuth(runtime.auth));
  app.use('/auth', createAuthRouter(runtime.auth, config.NODE_ENV === 'production'));
  app.use(createHealthRouter());
  app.use(createIntelligenceRouter(runtime, config.DEMO_MODE));
  app.use((_req, _res, next) => next(new AppError('Route not found', 404, 'NOT_FOUND')));
  app.use(errorHandler);
  return app;
}
