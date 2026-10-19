import { z } from 'zod';

import { httpUrlSchema, jsonValueSchema } from './common.js';

export const snapshotSchema = z.object({
  id: z.uuid(),
  competitorId: z.uuid(),
  pageId: z.uuid(),
  agentRunId: z.uuid().nullable(),
  sourceUrl: httpUrlSchema,
  contentHash: z.string().min(1),
  content: z.string(),
  extractedJson: jsonValueSchema.nullable(),
  screenshotUrl: httpUrlSchema.nullable(),
  createdAt: z.iso.datetime(),
});

export type Snapshot = z.infer<typeof snapshotSchema>;
