import { z } from 'zod';

import { httpUrlSchema } from './common.js';
import { paginationSchema } from './requests.js';

export const sharkInvestorSchema = z.object({
  name: z.string(),
  amountLakhs: z.number().nullable(),
  equity: z.number().nullable(),
  debtLakhs: z.number().nullable(),
});

export const startupCompetitorSchema = z.object({
  name: z.string().min(1).max(200),
  websiteUrl: httpUrlSchema,
  description: z.string(),
  reason: z.string().max(500),
  sourceUrl: httpUrlSchema.optional(),
});

export const scenarioSourceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  url: httpUrlSchema,
});

export const sharkTankScenarioSchema = z.object({
  operatingStatus: z.enum(['Operating', 'Shutdown', 'Acquired', 'Unknown']),
  currentValuation: z.string().trim().max(120).nullable(),
  valuationAsOf: z.string().trim().max(80).nullable(),
  latestFunding: z.string().trim().max(300).nullable(),
  revenueOrScale: z.string().trim().max(300).nullable(),
  summary: z.string().trim().min(1).max(1200),
  sources: z.array(scenarioSourceSchema).max(5),
});

export type SharkTankScenario = z.infer<typeof sharkTankScenarioSchema>;

export const founderProfileSchema = z.object({
  name: z.string().trim().min(1).max(200),
  role: z.string().trim().max(120).nullable(),
  linkedInUrl: httpUrlSchema.nullable(),
});

export const fundingRoundSchema = z.object({
  stage: z.string().trim().max(80).nullable(),
  date: z.string().trim().max(80).nullable(),
  amount: z.string().trim().max(120).nullable(),
  leadInvestor: z.string().trim().max(200).nullable(),
  investors: z.array(z.string().trim().max(200)).max(20),
  description: z.string().trim().max(500).nullable(),
  sourceUrl: httpUrlSchema.nullable(),
});

export const investorProfileSchema = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.enum(['VC', 'Angel', 'Accelerator', 'Corporate', 'Government', 'Unknown']).nullable(),
  note: z.string().trim().max(300).nullable(),
});

export const sharkTankEnrichmentSchema = z.object({
  founders: z.array(founderProfileSchema).max(20),
  foundedYear: z.number().int().min(1900).max(2100).nullable(),
  headquartersCity: z.string().trim().max(120).nullable(),
  headquartersState: z.string().trim().max(120).nullable(),
  companyType: z.string().trim().max(120).nullable(),
  businessModel: z.string().trim().max(500).nullable(),
  products: z.array(z.string().trim().max(200)).max(30),
  currentStatus: z.enum(['Operating', 'Shutdown', 'Acquired', 'Unknown']),
  currentValuation: z.string().trim().max(120).nullable(),
  valuationAsOf: z.string().trim().max(80).nullable(),
  latestFunding: z.string().trim().max(300).nullable(),
  revenueOrScale: z.string().trim().max(300).nullable(),
  employees: z.string().trim().max(200).nullable(),
  customers: z.string().trim().max(300).nullable(),
  milestones: z.array(z.string().trim().max(500)).max(30),
  fundingRounds: z.array(fundingRoundSchema).max(30),
  investors: z.array(investorProfileSchema).max(40),
  pitchSummary: z.string().trim().max(1200).nullable(),
  notes: z.string().trim().max(2000).nullable(),
  sources: z.array(scenarioSourceSchema).max(10),
});

export type SharkTankEnrichment = z.infer<typeof sharkTankEnrichmentSchema>;

export const sharkTankEnrichmentRecordSchema = z.object({
  profile: sharkTankEnrichmentSchema,
  generatedAt: z.iso.datetime(),
  attempts: z.number().int(),
  lastError: z.string().nullable(),
});

export type SharkTankEnrichmentRecord = z.infer<typeof sharkTankEnrichmentRecordSchema>;

export const sharkTankStartupSchema = z.object({
  id: z.uuid(),
  startupName: z.string(),
  season: z.number().int(),
  episodeNumber: z.number().int().nullable(),
  pitchNumber: z.number().int().nullable(),
  seasonStart: z.iso.datetime().nullable(),
  seasonEnd: z.iso.datetime().nullable(),
  originalAirDate: z.iso.datetime().nullable(),
  episodeTitle: z.string().nullable(),
  anchor: z.string().nullable(),
  industry: z.string().nullable(),
  ideaCategories: z.array(z.string()),
  businessDescription: z.string().nullable(),
  companyWebsite: z.string().nullable(),
  startedIn: z.number().int().nullable(),
  foundersCity: z.string().nullable(),
  foundersState: z.string().nullable(),
  yearlyRevenueLakhs: z.number().nullable(),
  monthlySalesLakhs: z.number().nullable(),
  grossMargin: z.number().nullable(),
  netMargin: z.number().nullable(),
  ebitda: z.number().nullable(),
  cashBurn: z.string().nullable(),
  skus: z.number().int().nullable(),
  hasPatents: z.boolean().nullable(),
  bootstrapped: z.boolean().nullable(),
  originalAskLakhs: z.number().nullable(),
  askEquity: z.number().nullable(),
  requestedValuation: z.number().nullable(),
  receivedOffer: z.boolean().nullable(),
  acceptedOffer: z.boolean().nullable(),
  dealAmountLakhs: z.number().nullable(),
  dealEquity: z.number().nullable(),
  dealDebtLakhs: z.number().nullable(),
  debtInterest: z.number().nullable(),
  dealValuation: z.number().nullable(),
  sharks: z.array(sharkInvestorSchema),
  dealConditions: z.boolean().nullable(),
  royaltyDeal: z.boolean().nullable(),
  advisoryEquity: z.number().nullable(),
  guestInvestorName: z.string().nullable(),
  allGuestNames: z.string().nullable(),
  discoveredCompetitors: z.array(startupCompetitorSchema),
  competitorsGeneratedAt: z.iso.datetime().nullable(),
  currentScenario: sharkTankScenarioSchema.nullable(),
  currentScenarioGeneratedAt: z.iso.datetime().nullable(),
  enrichment: sharkTankEnrichmentRecordSchema.nullable(),
  sourceUrl: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type SharkTankStartup = z.infer<typeof sharkTankStartupSchema>;
export type StartupCompetitor = z.infer<typeof startupCompetitorSchema>;

export const sharkTankQuerySchema = paginationSchema.extend({
  season: z.coerce.number().int().min(1).optional(),
  industry: z.string().trim().min(1).optional(),
  ideaCategory: z.string().trim().min(1).optional(),
  fundedOnly: z.stringbool().default(false),
  search: z.string().trim().min(1).max(200).optional(),
});

export type SharkTankQuery = z.infer<typeof sharkTankQuerySchema>;

export const sharkTankIdParamsSchema = z.object({ id: z.uuid() });

export const sharkTankListResponseSchema = z.object({
  data: z.array(sharkTankStartupSchema),
  meta: z.object({
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
  }),
});

export const sharkTankStartupResponseSchema = z.object({
  data: sharkTankStartupSchema,
});

export const sharkTankSummaryResponseSchema = z.object({
  data: z.object({
    total: z.number().int(),
    funded: z.number().int(),
    seasons: z.array(z.object({ season: z.number().int(), count: z.number().int() })),
    industries: z.array(z.object({ name: z.string(), count: z.number().int() })),
    ideaCategories: z.array(z.object({ name: z.string(), count: z.number().int() })),
  }),
});

export const startupCompetitorsSchema = z.object({
  competitors: z.array(startupCompetitorSchema).min(2).max(3),
});

export const sharkTankCompetitorsResponseSchema = z.object({
  data: z.object({
    competitors: z.array(startupCompetitorSchema),
    generatedAt: z.iso.datetime(),
  }),
});

export const sharkTankCompetitorRequestSchema = z.object({
  force: z.boolean().default(false),
});

export const sharkTankCompetitorBatchRequestSchema = z.object({
  limit: z.number().int().min(1).max(100).default(10),
  force: z.boolean().default(false),
});

export const sharkTankCompetitorBatchResponseSchema = z.object({
  data: z.object({
    processed: z.number().int(),
    discovered: z.number().int(),
    failed: z.number().int(),
    results: z.array(
      z.object({
        startupId: z.uuid(),
        status: z.enum(['discovered', 'failed']),
        generatedAt: z.iso.datetime().nullable(),
        error: z.string().nullable(),
      }),
    ),
  }),
});

export const sharkTankCompetitorStatusResponseSchema = z.object({
  data: z.object({
    total: z.number().int(),
    withCompetitors: z.number().int(),
    pending: z.number().int(),
  }),
});

export const sharkTankScenarioRequestSchema = z.object({
  force: z.boolean().default(false),
});

export const sharkTankScenarioResponseSchema = z.object({
  data: z.object({
    scenario: sharkTankScenarioSchema.nullable(),
    generatedAt: z.iso.datetime().nullable(),
  }),
});

export const sharkTankEnrichmentRequestSchema = z.object({
  force: z.boolean().default(false),
});

export const sharkTankEnrichmentBatchRequestSchema = z.object({
  limit: z.number().int().min(1).max(100).default(10),
  force: z.boolean().default(false),
});

export const sharkTankEnrichmentResponseSchema = z.object({
  data: sharkTankEnrichmentRecordSchema,
});

export const sharkTankEnrichmentBatchResponseSchema = z.object({
  data: z.object({
    processed: z.number().int(),
    enriched: z.number().int(),
    failed: z.number().int(),
    results: z.array(
      z.object({
        startupId: z.uuid(),
        status: z.enum(['enriched', 'failed']),
        generatedAt: z.iso.datetime().nullable(),
        error: z.string().nullable(),
      }),
    ),
  }),
});

export const sharkTankEnrichmentStatusResponseSchema = z.object({
  data: z.object({
    total: z.number().int(),
    enriched: z.number().int(),
    failed: z.number().int(),
    pending: z.number().int(),
  }),
});
