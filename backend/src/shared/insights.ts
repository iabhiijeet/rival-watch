import { z } from 'zod';

import { classificationSchema } from './common.js';

export const insightQuerySchema = z.object({
  companyId: z.uuid().optional(),
  days: z.coerce.number().int().min(1).max(90).default(30),
});
export type InsightQuery = z.infer<typeof insightQuerySchema>;

export const insightBucketSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  total: z.number().int().nonnegative(),
  significant: z.number().int().nonnegative(),
  minor: z.number().int().nonnegative(),
  noise: z.number().int().nonnegative(),
});
export type InsightBucket = z.infer<typeof insightBucketSchema>;

export const topCompetitorSchema = z.object({
  competitorId: z.uuid(),
  name: z.string(),
  changes: z.number().int().nonnegative(),
  significant: z.number().int().nonnegative(),
});

export const insightsSchema = z.object({
  from: z.iso.datetime(),
  to: z.iso.datetime(),
  totalChanges: z.number().int().nonnegative(),
  significantChanges: z.number().int().nonnegative(),
  activeCompetitors: z.number().int().nonnegative(),
  byClassification: z.object({
    significant: z.number().int().nonnegative(),
    minor: z.number().int().nonnegative(),
    noise: z.number().int().nonnegative(),
  }),
  buckets: z.array(insightBucketSchema),
  topCompetitors: z.array(topCompetitorSchema),
});
export type Insights = z.infer<typeof insightsSchema>;
export const classificationCountsSchema = z.record(classificationSchema, z.number().int());
