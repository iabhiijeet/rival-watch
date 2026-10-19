import { z } from 'zod';

import { classificationSchema } from './common.js';

export const changeSchema = z.object({
  id: z.uuid(),
  competitorId: z.uuid(),
  pageId: z.uuid(),
  agentRunId: z.uuid(),
  previousSnapshotId: z.uuid().nullable(),
  currentSnapshotId: z.uuid(),
  summary: z.string().trim().min(1),
  diff: z.string(),
  classification: classificationSchema,
  reasoning: z.string().min(1),
  impact: z.string().nullable(),
  recommendation: z.string().nullable(),
  detectedAt: z.iso.datetime(),
});

export type Change = z.infer<typeof changeSchema>;
