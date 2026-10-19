import { z } from 'zod';

import { httpUrlSchema, jsonValueSchema } from './common.js';

export const companySchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  websiteUrl: httpUrlSchema,
  description: z.string().nullable(),
  brand: jsonValueSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Company = z.infer<typeof companySchema>;
