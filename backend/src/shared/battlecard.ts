import { z } from 'zod';

import { jsonValueSchema } from './common.js';

export const battlecardSchema = z.object({
  id: z.uuid(),
  competitorId: z.uuid(),
  content: jsonValueSchema,
  generatedAt: z.iso.datetime(),
});
export type Battlecard = z.infer<typeof battlecardSchema>;
