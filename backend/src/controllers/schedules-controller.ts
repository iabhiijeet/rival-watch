import { z } from 'zod';

import type { Runtime } from '../config/runtime.js';
import {
  scheduleIdParamsSchema,
  scheduleQuerySchema,
  scheduleUpsertSchema,
} from '../shared/index.js';
import { validatedController } from './validated-controller.js';

export function createSchedulesController(runtime: Runtime) {
  const service = runtime.schedules;
  return {
    list: validatedController(
      z.object({ query: scheduleQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({
          data: await service.list(query.companyId, query.limit, query.offset),
        });
      },
    ),
    upsert: validatedController(
      z.object({ body: scheduleUpsertSchema }),
      async ({ body }, _req, res) => {
        res.json({
          data: await service.upsert(body.pageId, body.intervalMinutes, body.enabled),
        });
      },
    ),
    remove: validatedController(
      z.object({ params: scheduleIdParamsSchema }),
      async ({ params }, _req, res) => {
        await service.remove(params.id);
        res.status(204).end();
      },
    ),
  };
}
