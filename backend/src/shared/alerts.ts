import { z } from 'zod';

import { classificationSchema } from './common.js';
import { paginationSchema } from './requests.js';

export const alertRuleSchema = z.object({
  id: z.uuid(),
  companyId: z.uuid(),
  competitorId: z.uuid().nullable(),
  name: z.string().min(1).max(120),
  classification: classificationSchema,
  keyword: z.string().nullable(),
  enabled: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type AlertRule = z.infer<typeof alertRuleSchema>;

export const alertRuleCreateSchema = z.strictObject({
  companyId: z.uuid(),
  competitorId: z.uuid().nullable().optional(),
  name: z.string().trim().min(1).max(120),
  classification: classificationSchema,
  keyword: z.string().trim().min(1).max(120).nullable().optional(),
  enabled: z.boolean().default(true),
});
export type AlertRuleCreate = z.infer<typeof alertRuleCreateSchema>;

export const alertRuleUpdateSchema = z
  .strictObject({
    competitorId: z.uuid().nullable().optional(),
    name: z.string().trim().min(1).max(120).optional(),
    classification: classificationSchema.optional(),
    keyword: z.string().trim().min(1).max(120).nullable().optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Supply at least one field');
export type AlertRuleUpdate = z.infer<typeof alertRuleUpdateSchema>;

export const alertRuleQuerySchema = paginationSchema.extend({
  companyId: z.uuid().optional(),
});
export const alertRuleIdParamsSchema = z.object({ id: z.uuid() });

export const notificationSchema = z.object({
  id: z.uuid(),
  companyId: z.uuid(),
  alertRuleId: z.uuid().nullable(),
  changeId: z.uuid().nullable(),
  competitorId: z.uuid().nullable(),
  title: z.string().min(1),
  body: z.string(),
  classification: classificationSchema.nullable(),
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Notification = z.infer<typeof notificationSchema>;

export const notificationQuerySchema = paginationSchema.extend({
  companyId: z.uuid().optional(),
  unreadOnly: z.stringbool().default(false),
});
export const notificationIdParamsSchema = z.object({ id: z.uuid() });
export const unreadQuerySchema = z.object({ companyId: z.uuid().optional() });
