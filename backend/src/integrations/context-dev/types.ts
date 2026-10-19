import { z } from 'zod';

import { httpUrlSchema, jsonValueSchema } from '../../shared/index.js';

export const searchResultSchema = z.object({
  title: z.string(),
  url: httpUrlSchema,
  description: z.string(),
});
export const scrapeResultSchema = z.object({
  url: httpUrlSchema,
  markdown: z.string().max(500_000),
  extractedJson: jsonValueSchema.nullable(),
  screenshotUrl: httpUrlSchema.nullable(),
  warnings: z.array(z.string()),
});
export type SearchResult = z.infer<typeof searchResultSchema>;
export type ScrapeResult = z.infer<typeof scrapeResultSchema>;
export type ScrapeOptions = {
  jsonSchema?: Record<string, unknown>;
  screenshot?: boolean;
  forceFresh?: boolean;
};
export type BrandResult = {
  name: string;
  description: string;
  brand: z.infer<typeof jsonValueSchema>;
};
export type AnswerResult = { answer: string; sources: string[] };
export type MonitorInput = { name: string; url: string; webhookUrl: string };
export type MonitorResult = { id: string; secret: string | null };
export type GatewayResponse<T> = { data: T; creditsUsed: number | null };
export type ScrapeGatewayResult = ScrapeResult & { screenshotDataUrl?: string | null };

export interface ContextGateway {
  searchWeb(query: string): Promise<GatewayResponse<SearchResult[]>>;
  scrapePage(url: string, options: ScrapeOptions): Promise<GatewayResponse<ScrapeGatewayResult>>;
  mapSite(url: string): Promise<GatewayResponse<string[]>>;
  getBrand(url: string): Promise<GatewayResponse<BrandResult>>;
  createMonitor(input: MonitorInput): Promise<GatewayResponse<MonitorResult>>;
  deleteMonitor(id: string): Promise<GatewayResponse<null>>;
  setMonitorActive(id: string, active: boolean): Promise<GatewayResponse<null>>;
  answerQuestion(question: string): Promise<GatewayResponse<AnswerResult>>;
}
