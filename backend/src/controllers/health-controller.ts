import type { RequestHandler } from 'express';

import { healthResponseSchema } from '../shared/index.js';

export const getHealth: RequestHandler = (_req, res) => {
  res.json(
    healthResponseSchema.parse({
      status: 'ok',
      service: 'rivalwatch-api',
      timestamp: new Date().toISOString(),
    }),
  );
};
