import { z } from 'zod';

import type { Runtime } from '../config/runtime.js';
import type { AuthRequest } from '../middleware/auth.js';
import {
  sharkTankCompetitorBatchRequestSchema,
  sharkTankCompetitorRequestSchema,
  sharkTankEnrichmentBatchRequestSchema,
  sharkTankEnrichmentRequestSchema,
  sharkTankIdParamsSchema,
  sharkTankQuerySchema,
  sharkTankScenarioRequestSchema,
  type SharkTankStartup,
} from '../shared/index.js';
import { validatedController } from './validated-controller.js';

/** Guests see the public pitch record only, never paid research results. */
function forViewer(startup: SharkTankStartup, authenticated: boolean) {
  if (authenticated) return startup;
  return {
    ...startup,
    discoveredCompetitors: [],
    competitorsGeneratedAt: null,
    currentScenario: null,
    currentScenarioGeneratedAt: null,
    enrichment: null,
  };
}

export function createSharkTankController(runtime: Runtime) {
  const service = runtime.sharkTank;
  return {
    list: validatedController(
      z.object({ query: sharkTankQuerySchema }),
      async ({ query }, req, res) => {
        const { data, total } = await service.list(query);
        const authenticated = Boolean((req as AuthRequest).auth);
        res.json({
          data: data.map((startup) => forViewer(startup, authenticated)),
          meta: { total, limit: query.limit, offset: query.offset },
        });
      },
    ),
    summary: validatedController(z.object({}), async (_input, _req, res) => {
      res.json({ data: await service.summary() });
    }),
    get: validatedController(
      z.object({ params: sharkTankIdParamsSchema }),
      async ({ params }, req, res) => {
        const startup = await service.get(params.id);
        const authenticated = Boolean((req as AuthRequest).auth);
        res.json({ data: forViewer(startup, authenticated) });
      },
    ),
    discoverCompetitors: validatedController(
      z.object({ params: sharkTankIdParamsSchema, body: sharkTankCompetitorRequestSchema }),
      async ({ params, body }, _req, res) => {
        res.json({ data: await service.discoverCompetitors(params.id, body.force) });
      },
    ),
    competitorStatus: validatedController(z.object({}), async (_input, _req, res) => {
      res.json({ data: await service.competitorStatus() });
    }),
    competitorBatch: validatedController(
      z.object({ body: sharkTankCompetitorBatchRequestSchema }),
      async ({ body }, _req, res) => {
        res.json({ data: await service.runCompetitorBatch(body) });
      },
    ),
    researchScenario: validatedController(
      z.object({ params: sharkTankIdParamsSchema, body: sharkTankScenarioRequestSchema }),
      async ({ params, body }, _req, res) => {
        res.json({ data: await service.researchScenario(params.id, body.force) });
      },
    ),
    getEnrichment: validatedController(
      z.object({ params: sharkTankIdParamsSchema }),
      async ({ params }, _req, res) => {
        res.json({ data: await runtime.sharkTankEnrichment.getEnrichment(params.id) });
      },
    ),
    enrich: validatedController(
      z.object({ params: sharkTankIdParamsSchema, body: sharkTankEnrichmentRequestSchema }),
      async ({ params, body }, _req, res) => {
        res.json({ data: await runtime.sharkTankEnrichment.enrichStartup(params.id, body.force) });
      },
    ),
    enrichBatch: validatedController(
      z.object({ body: sharkTankEnrichmentBatchRequestSchema }),
      async ({ body }, _req, res) => {
        res.json({ data: await runtime.sharkTankEnrichment.runBatch(body) });
      },
    ),
    enrichmentStatus: validatedController(z.object({}), async (_input, _req, res) => {
      res.json({ data: await runtime.sharkTankEnrichment.enrichmentStatus() });
    }),
  };
}
