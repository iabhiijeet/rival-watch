import {
  battlecardsQuerySchema,
  changesQuerySchema,
  chatRequestSchema,
  type ChatStreamEvent,
  checkNowRequestSchema,
  demoRequestSchema,
  eventsQuerySchema,
  idParamsSchema,
  onboardingConfirmSchema,
  onboardingRequestSchema,
} from '@rivalwatch/shared';
import { z } from 'zod';

import type { Runtime } from '../config/runtime.js';
import { AppError } from '../utils/app-error.js';
import { validatedController } from './validated-controller.js';

export function createIntelligenceController(runtime: Runtime, demoEnabled: boolean) {
  const { intelligence: service, jobs } = runtime;
  return {
    onboarding: validatedController(
      z.object({ body: onboardingRequestSchema }),
      async ({ body }, _req, res) => {
        res.status(202).json({
          data: (await jobs.enqueue({ kind: 'onboarding', ...body })).run,
        });
      },
    ),
    confirmOnboarding: validatedController(
      z.object({ body: onboardingConfirmSchema }),
      async ({ body }, _req, res) => {
        res
          .status(202)
          .json({ data: await service.confirmOnboarding(body.runId, body.websiteUrls) });
      },
    ),
    seedDemo: validatedController(
      z.object({ body: z.strictObject({}) }),
      async (_body, _req, res) => {
        if (!demoEnabled) throw new AppError('Demo mode is disabled', 403, 'DEMO_DISABLED');
        res.json({ companyId: await runtime.seedDemo() });
      },
    ),
    checkNow: validatedController(
      z.object({ body: checkNowRequestSchema }),
      async ({ body }, _req, res) => {
        res.status(202).json({ data: await service.checkNow(body.pageId) });
      },
    ),
    changes: validatedController(
      z.object({ query: changesQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({
          data: await service.changes({
            limit: query.limit,
            offset: query.offset,
            ...(query.competitorId ? { competitorId: query.competitorId } : {}),
            ...(query.classification ? { classification: query.classification } : {}),
            ...(query.since ? { since: query.since } : {}),
          }),
        });
      },
    ),
    battlecards: validatedController(
      z.object({ query: battlecardsQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({
          data: await service.battlecards(query.competitorId, query.limit, query.offset),
        });
      },
    ),
    chat: validatedController(z.object({ body: chatRequestSchema }), async ({ body }, req, res) => {
      if (!req.get('accept')?.includes('text/event-stream')) {
        res.json(await service.chat(body));
        return;
      }
      if (body.competitorId) await service.competitor(body.competitorId);
      res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();
      const heartbeat = setInterval(() => {
        if (!res.destroyed) res.write(': heartbeat\n\n');
      }, 15_000);
      const emit = (event: ChatStreamEvent) => {
        if (!res.destroyed) res.write(`data: ${JSON.stringify(event)}\n\n`);
      };
      try {
        const result = await service.chat(body, emit);
        emit({ type: 'done', ...result });
      } catch {
        emit({ type: 'error', message: 'Unable to complete the answer. Please try again.' });
      } finally {
        clearInterval(heartbeat);
        res.end();
      }
    }),
    usage: validatedController(z.object({ query: z.object({}) }), async (_input, _req, res) => {
      res.json({ data: await service.usage() });
    }),
    run: validatedController(
      z.object({ params: idParamsSchema }),
      async ({ params }, _req, res) => {
        res.json({ data: await service.run(params.id) });
      },
    ),
    demo: validatedController(
      z.object({ body: demoRequestSchema }),
      async ({ body }, _req, res) => {
        if (!demoEnabled) throw new AppError('Demo simulation is disabled', 403, 'DEMO_DISABLED');
        if (body.pageId) await service.page(body.pageId);
        res.status(202).json({ data: (await jobs.enqueue({ kind: 'demo', ...body })).run });
      },
    ),
    events: validatedController(
      z.object({ query: eventsQuerySchema }),
      async ({ query }, req, res) => {
        if (query.runId) await service.run(query.runId);
        const cursor = req.get('last-event-id') ?? query.after;
        if (cursor && !z.uuid().safeParse(cursor).success)
          throw new AppError('Last-Event-ID must be an event UUID', 400, 'INVALID_CURSOR');
        await runtime.streams.stream(res, query.runId, cursor);
      },
    ),
  };
}
