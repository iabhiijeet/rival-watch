import type { RequestHandler } from 'express';
import type { z } from 'zod';

import { AppError } from '../utils/app-error.js';

// Validate { body, params, query }; controllers read the parsed result from res.locals.validated.
// Express 5's req.query is a getter, so do not overwrite request properties.
export function validate(schema: z.ZodType): RequestHandler {
  return async (req, res, next) => {
    const result = await schema.safeParseAsync({
      body: req.body,
      params: req.params,
      query: req.query,
    });
    if (!result.success) {
      next(
        new AppError(
          'Request validation failed',
          400,
          'VALIDATION_ERROR',
          result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      );
      return;
    }
    res.locals.validated = result.data;
    next();
  };
}
