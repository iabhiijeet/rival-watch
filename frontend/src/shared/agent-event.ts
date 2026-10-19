import { z } from 'zod';

export const agentEventSchema = z.object({
  id: z.uuid(),
  runId: z.uuid(),
  competitorId: z.uuid().optional(),
  node: z.string().min(1),
  type: z.enum([
    'run.started',
    'run.completed',
    'run.failed',
    'node.started',
    'tool.called',
    'result',
    'error',
    'retry',
  ]),
  message: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.iso.datetime(),
});

export type AgentEvent = z.infer<typeof agentEventSchema>;
