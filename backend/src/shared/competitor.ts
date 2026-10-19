import { z } from 'zod';

import { httpUrlSchema, jsonValueSchema } from './common.js';

export const competitorSchema = z.object({
  id: z.uuid(),
  companyId: z.uuid(),
  name: z.string().trim().min(1).max(200),
  websiteUrl: httpUrlSchema,
  description: z.string().nullable(),
  brand: jsonValueSchema.nullable().default(null),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Competitor = z.infer<typeof competitorSchema>;
