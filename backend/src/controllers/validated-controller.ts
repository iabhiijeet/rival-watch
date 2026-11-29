import type { Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';

import { validate } from '../middleware/validate.js';

export function validatedController<T>(
  _schema: z.ZodType<T>,
  action: (input: T, req: Request, res: Response) => unknown | Promise<unknown>,
): RequestHandler[] {
  return [
    validate(_schema),
    async (req, res) => {
      // `validate` already parsed (and possibly transformed) the request. Parsing again
      // would fail for schemas like `z.stringbool()` whose output is not valid input.
      await action(res.locals.validated as T, req, res);
    },
  ];
}
