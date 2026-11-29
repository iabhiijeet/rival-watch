import { z } from 'zod';

import { agentRunSchema } from './agent-run.js';
import { alertRuleSchema, notificationSchema } from './alerts.js';
import { battlecardSchema } from './battlecard.js';
import { changeSchema } from './change.js';
import { companySchema } from './company.js';
import { insightsSchema } from './insights.js';
import { checkScheduleSchema } from './schedules.js';
import { snapshotSchema } from './snapshot.js';
import { trackedPageSchema } from './tracked-page.js';

export const agentRunResponseSchema = z.object({ data: agentRunSchema });
export const changesResponseSchema = z.object({ data: z.array(changeSchema) });
export const companiesResponseSchema = z.object({ data: z.array(companySchema) });
export const battlecardsResponseSchema = z.object({ data: z.array(battlecardSchema) });
export const trackedPagesResponseSchema = z.object({ data: z.array(trackedPageSchema) });
export const snapshotsResponseSchema = z.object({ data: z.array(snapshotSchema) });
export const alertRulesResponseSchema = z.object({ data: z.array(alertRuleSchema) });
export const notificationsResponseSchema = z.object({ data: z.array(notificationSchema) });
export const unreadCountResponseSchema = z.object({ data: z.object({ count: z.number().int() }) });
export const schedulesResponseSchema = z.object({ data: z.array(checkScheduleSchema) });
export const insightsResponseSchema = z.object({ data: insightsSchema });
export const chatResponseSchema = z.object({ runId: z.uuid(), answer: z.string() });
export const chatStreamEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('reset') }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  chatResponseSchema.extend({ type: z.literal('done') }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);
export type ChatStreamEvent = z.infer<typeof chatStreamEventSchema>;
export const usageEntrySchema = z.object({
  id: z.uuid(),
  operation: z.string(),
  creditsUsed: z.number().nonnegative().nullable(),
  mocked: z.boolean(),
  cached: z.boolean(),
  success: z.boolean(),
  durationMs: z.number().nonnegative(),
  createdAt: z.iso.datetime(),
});
export const usageResponseSchema = z.object({
  data: z.object({
    calls: z.number(),
    creditsUsed: z.number(),
    unknownCreditCalls: z.number(),
    entries: z.array(usageEntrySchema),
  }),
});
export type UsageEntry = z.infer<typeof usageEntrySchema>;
