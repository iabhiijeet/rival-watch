import { healthResponseSchema } from '@rivalwatch/shared';
import type { RequestHandler } from 'express';

export const getHealth: RequestHandler = (_req, res) => {
  res.json(
    healthResponseSchema.parse({
      status: 'ok',
      service: 'rivalwatch-api',
      timestamp: new Date().toISOString(),
    }),
  );
};
