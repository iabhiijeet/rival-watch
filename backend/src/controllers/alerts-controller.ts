import { z } from 'zod';

import type { Runtime } from '../config/runtime.js';
import {
  alertRuleCreateSchema,
  alertRuleIdParamsSchema,
  alertRuleQuerySchema,
  alertRuleUpdateSchema,
  notificationIdParamsSchema,
  notificationQuerySchema,
  unreadQuerySchema,
} from '../shared/index.js';
import { validatedController } from './validated-controller.js';

export function createAlertsController(runtime: Runtime) {
  const service = runtime.alerts;
  return {
    listRules: validatedController(
      z.object({ query: alertRuleQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({
          data: await service.listRules(query.companyId, query.limit, query.offset),
        });
      },
    ),
    createRule: validatedController(
      z.object({ body: alertRuleCreateSchema }),
      async ({ body }, _req, res) => {
        res.status(201).json({ data: await service.createRule(body) });
      },
    ),
    updateRule: validatedController(
      z.object({ params: alertRuleIdParamsSchema, body: alertRuleUpdateSchema }),
      async ({ params, body }, _req, res) => {
        res.json({ data: await service.updateRule(params.id, body) });
      },
    ),
    deleteRule: validatedController(
      z.object({ params: alertRuleIdParamsSchema }),
      async ({ params }, _req, res) => {
        await service.deleteRule(params.id);
        res.status(204).end();
      },
    ),
    notifications: validatedController(
      z.object({ query: notificationQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({
          data: await service.listNotifications({
            ...(query.companyId ? { companyId: query.companyId } : {}),
            unreadOnly: query.unreadOnly,
            limit: query.limit,
            offset: query.offset,
          }),
        });
      },
    ),
    unread: validatedController(
      z.object({ query: unreadQuerySchema }),
      async ({ query }, _req, res) => {
        res.json({ data: { count: await service.unreadCount(query.companyId) } });
      },
    ),
    markRead: validatedController(
      z.object({ params: notificationIdParamsSchema }),
      async ({ params }, _req, res) => {
        await service.markRead(params.id);
        res.status(204).end();
      },
    ),
    markAllRead: validatedController(
      z.object({ body: z.strictObject({ companyId: z.uuid().optional() }) }),
      async ({ body }, _req, res) => {
        res.json({ data: { count: await service.markAllRead(body.companyId) } });
      },
    ),
  };
}
