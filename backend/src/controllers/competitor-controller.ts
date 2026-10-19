import { z } from 'zod';

import type { IntelligenceService } from '../services/intelligence-service.js';
import {
  competitorCreateSchema,
  competitorQuerySchema,
  competitorUpdateSchema,
  idParamsSchema,
} from '../shared/index.js';
import { validatedController } from './validated-controller.js';

export function createCompetitorController(service: IntelligenceService) {
  return {
    companies: validatedController(z.object({ query: z.object({}) }), async (_input, _req, res) => {
      res.json({ data: await service.companies() });
    }),
    list: validatedController(
      z.object({ query: competitorQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({ data: await service.competitors(query.companyId, query.limit, query.offset) });
      },
    ),
    get: validatedController(
      z.object({ params: idParamsSchema }),
      async ({ params }, _req, res) => {
        res.json({ data: await service.competitor(params.id) });
      },
    ),
    create: validatedController(
      z.object({ body: competitorCreateSchema }),
      async ({ body }, _req, res) => {
        res.status(201).json({ data: await service.createCompetitor(body) });
      },
    ),
    update: validatedController(
      z.object({ params: idParamsSchema, body: competitorUpdateSchema }),
      async ({ params, body }, _req, res) => {
        res.json({ data: await service.updateCompetitor(params.id, body) });
      },
    ),
    delete: validatedController(
      z.object({ params: idParamsSchema }),
      async ({ params }, _req, res) => {
        await service.deleteCompetitor(params.id);
        res.status(204).end();
      },
    ),
  };
}
