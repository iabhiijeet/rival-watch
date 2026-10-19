import type { Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';

import { validate } from '../middleware/validate.js';

export function validatedController<T>(
  schema: z.ZodType<T>,
  action: (input: T, req: Request, res: Response) => unknown | Promise<unknown>,
): RequestHandler[] {
  return [
    validate(schema),
    async (req, res) => {
      // Re-parse the middleware result at the typed boundary instead of asserting Express's untyped locals.
      await action(schema.parse(res.locals.validated), req, res);
    },
  ];
}
