import { z } from 'zod';

import { httpUrlSchema, pageKindSchema } from './common.js';

export const trackedPageSchema = z.object({
  id: z.uuid(),
  competitorId: z.uuid(),
  url: httpUrlSchema,
  kind: pageKindSchema,
  enabled: z.boolean(),
  monitorId: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type TrackedPage = z.infer<typeof trackedPageSchema>;
