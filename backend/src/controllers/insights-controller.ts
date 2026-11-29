import { z } from 'zod';

import type { Runtime } from '../config/runtime.js';
import { insightQuerySchema } from '../shared/index.js';
import { validatedController } from './validated-controller.js';

export function createInsightsController(runtime: Runtime) {
  return {
    get: validatedController(
      z.object({ query: insightQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({ data: await runtime.insights.get(query) });
      },
    ),
  };
}
