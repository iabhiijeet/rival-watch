import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export const requestId: RequestHandler = (req, res, next) => {
  const incomingId = req.get('x-request-id');
  const id = incomingId && uuidPattern.test(incomingId) ? incomingId : randomUUID();
  res.locals.requestId = id;
  res.setHeader('x-request-id', id);
  next();
};
