import { z } from 'zod';

import { competitorSchema } from './competitor.js';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('rivalwatch-api'),
  timestamp: z.iso.datetime(),
});

export const validationIssueSchema = z.object({ path: z.string(), message: z.string() });

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    details: z.array(validationIssueSchema).optional(),
  }),
});

export { competitorCreateSchema as createCompetitorRequestSchema } from './requests.js';
export const competitorResponseSchema = z.object({ data: competitorSchema });
export const listCompetitorsResponseSchema = z.object({ data: z.array(competitorSchema) });

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type ValidationIssue = z.infer<typeof validationIssueSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
export type { CompetitorCreate as CreateCompetitorRequest } from './requests.js';
export type CompetitorResponse = z.infer<typeof competitorResponseSchema>;
export type ListCompetitorsResponse = z.infer<typeof listCompetitorsResponseSchema>;
