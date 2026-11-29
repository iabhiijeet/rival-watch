import { z } from 'zod';

import { paginationSchema } from './requests.js';

export const scheduleIntervalSchema = z.union([
  z.literal(60),
  z.literal(360),
  z.literal(720),
  z.literal(1440),
]);
export type ScheduleInterval = z.infer<typeof scheduleIntervalSchema>;

export const checkScheduleSchema = z.object({
  id: z.uuid(),
  pageId: z.uuid(),
  intervalMinutes: scheduleIntervalSchema,
  enabled: z.boolean(),
  nextRunAt: z.iso.datetime(),
  lastRunAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type CheckSchedule = z.infer<typeof checkScheduleSchema>;

export const scheduleUpsertSchema = z.strictObject({
  pageId: z.uuid(),
  intervalMinutes: scheduleIntervalSchema,
  enabled: z.boolean().default(true),
});
export type ScheduleUpsert = z.infer<typeof scheduleUpsertSchema>;

export const scheduleQuerySchema = paginationSchema.extend({
  companyId: z.uuid().optional(),
});
export const scheduleIdParamsSchema = z.object({ id: z.uuid() });
