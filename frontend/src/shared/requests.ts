import { z } from 'zod';

import { discoveredCompetitorsSchema } from './analysis.js';
import { classificationSchema, httpUrlSchema, pageKindSchema } from './common.js';

export const idParamsSchema = z.object({ id: z.uuid() });
export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().nonnegative().default(0),
});
export const onboardingRequestSchema = z.strictObject({
  websiteUrl: httpUrlSchema,
  discoverOnly: z.boolean().default(false),
});
export const onboardingConfirmSchema = z.strictObject({
  runId: z.uuid(),
  websiteUrls: z.array(httpUrlSchema).min(1).max(5),
});
export const onboardingResultSchema = z.object({
  discoverOnly: z.boolean().default(false),
  company: z.object({ id: z.uuid(), websiteUrl: httpUrlSchema }),
  suggestions: discoveredCompetitorsSchema.shape.competitors,
});
export const competitorCreateSchema = z.strictObject({
  companyId: z.uuid(),
  name: z.string().trim().min(1).max(200),
  websiteUrl: httpUrlSchema,
  description: z.string().max(4_000).nullable().default(null),
});
export const competitorUpdateSchema = competitorCreateSchema
  .omit({ companyId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Supply at least one field');
export const competitorQuerySchema = paginationSchema.extend({ companyId: z.uuid().optional() });
export const trackedPageCreateSchema = z.strictObject({
  competitorId: z.uuid(),
  url: httpUrlSchema,
  kind: pageKindSchema.default('other'),
  enabled: z.boolean().default(true),
  createMonitor: z.boolean().default(false),
});
export const trackedPageUpdateSchema = z.strictObject({ enabled: z.boolean() });
export const trackedPageQuerySchema = paginationSchema.extend({
  competitorId: z.uuid().optional(),
});
export const checkNowRequestSchema = z.strictObject({ pageId: z.uuid() });
export const changesQuerySchema = paginationSchema.extend({
  competitorId: z.uuid().optional(),
  classification: classificationSchema.optional(),
  since: z.iso.datetime().optional(),
});
export const battlecardsQuerySchema = paginationSchema.extend({
  competitorId: z.uuid().optional(),
});
export const chatRequestSchema = z.strictObject({
  message: z.string().trim().min(1).max(4_000),
  competitorId: z.uuid().optional(),
  since: z.iso.datetime().optional(),
});
export const demoRequestSchema = z.strictObject({
  pageId: z.uuid().optional(),
  content: z.string().min(1).max(100_000).optional(),
});
export const eventsQuerySchema = z.object({
  runId: z.uuid().optional(),
  after: z.uuid().optional(),
});
export const webhookQuerySchema = z.object({ pageId: z.uuid().optional() });
export const contextWebhookSchema = z.object({
  event: z.literal('change.detected'),
  id: z.string().min(1).max(200),
  created_at: z.iso.datetime(),
  data: z.object({
    change: z.object({ monitor_id: z.string().min(1), url: httpUrlSchema.optional() }),
  }),
});
export const queuedJobSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('onboarding'),
    websiteUrl: httpUrlSchema,
    discoverOnly: z.boolean().default(false),
    selected: z
      .array(discoveredCompetitorsSchema.shape.competitors.element)
      .min(1)
      .max(5)
      .optional(),
  }),
  z.object({ kind: z.literal('analysis'), pageId: z.uuid() }),
  demoRequestSchema.extend({ kind: z.literal('demo') }),
]);
export type QueuedJob = z.infer<typeof queuedJobSchema>;
export type CompetitorCreate = z.infer<typeof competitorCreateSchema>;
export type CompetitorUpdate = z.infer<typeof competitorUpdateSchema>;
export type TrackedPageCreate = z.infer<typeof trackedPageCreateSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ContextWebhook = z.infer<typeof contextWebhookSchema>;
