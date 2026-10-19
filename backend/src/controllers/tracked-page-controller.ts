import {
  idParamsSchema,
  paginationSchema,
  trackedPageCreateSchema,
  trackedPageQuerySchema,
  trackedPageUpdateSchema,
} from '@rivalwatch/shared';
import { z } from 'zod';

import type { IntelligenceService } from '../services/intelligence-service.js';
import { validatedController } from './validated-controller.js';

export function createTrackedPageController(service: IntelligenceService) {
  return {
    list: validatedController(
      z.object({ query: trackedPageQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({ data: await service.pages(query.competitorId, query.limit, query.offset) });
      },
    ),
    get: validatedController(
      z.object({ params: idParamsSchema }),
      async ({ params }, _req, res) => {
        res.json({ data: await service.page(params.id) });
      },
    ),
    create: validatedController(
      z.object({ body: trackedPageCreateSchema }),
      async ({ body }, _req, res) => {
        res.status(201).json({ data: await service.createPage(body) });
      },
    ),
    update: validatedController(
      z.object({ params: idParamsSchema, body: trackedPageUpdateSchema }),
      async ({ params, body }, _req, res) => {
        res.json({ data: await service.updatePage(params.id, body.enabled) });
      },
    ),
    delete: validatedController(
      z.object({ params: idParamsSchema }),
      async ({ params }, _req, res) => {
        await service.deletePage(params.id);
        res.status(204).end();
      },
    ),
    snapshots: validatedController(
      z.object({ params: idParamsSchema, query: paginationSchema }),
      async ({ params, query }, _req, res) => {
        res.json({ data: await service.snapshots(params.id, query.limit, query.offset) });
      },
    ),
  };
}
