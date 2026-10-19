import { z } from 'zod';

import { classificationSchema, httpUrlSchema } from './common.js';

export const classifierResultSchema = z.strictObject({
  classification: classificationSchema,
  reasoning: z.string().trim().min(1).max(4_000),
});
export const strategistResultSchema = z.strictObject({
  whatThisMeans: z.string().trim().min(1).max(4_000),
  recommendation: z.string().trim().min(1).max(4_000),
});
export const discoveredCompetitorsSchema = z.object({
  competitors: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        websiteUrl: httpUrlSchema,
        description: z.string(),
      }),
    )
    .min(3)
    .max(5),
});
export const diffResultSchema = z.object({
  hasChanges: z.boolean(),
  patch: z.string(),
  addedLines: z.number().int().nonnegative().nullable(),
  removedLines: z.number().int().nonnegative().nullable(),
  truncated: z.boolean(),
});
export type ClassifierResult = z.infer<typeof classifierResultSchema>;
export type StrategistResult = z.infer<typeof strategistResultSchema>;
export type DiffResult = z.infer<typeof diffResultSchema>;
export type DiscoveredCompetitors = z.infer<typeof discoveredCompetitorsSchema>;
