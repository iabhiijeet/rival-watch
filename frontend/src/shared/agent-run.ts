import { z } from 'zod';

import { jsonValueSchema, runKindSchema, runStatusSchema } from './common.js';

export const agentRunSchema = z.object({
  id: z.uuid(),
  kind: runKindSchema,
  status: runStatusSchema,
  companyId: z.uuid().nullable(),
  pageId: z.uuid().nullable(),
  result: jsonValueSchema.nullable(),
  error: z.string().nullable(),
  createdAt: z.iso.datetime(),
  startedAt: z.iso.datetime().nullable(),
  completedAt: z.iso.datetime().nullable(),
});
export type AgentRun = z.infer<typeof agentRunSchema>;
