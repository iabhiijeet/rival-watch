import ContextDev from 'context.dev';
import { z } from 'zod';

import type { ApiConfig } from '../../config/env.js';
import { errorStatus } from '../../llm/fallback.js';
import { toJson } from '../../repositories/serialize.js';
import { AppError } from '../../utils/app-error.js';
import type { ContextGateway, GatewayResponse, MonitorInput, ScrapeOptions } from './types.js';

const creditMetadataSchema = z.object({
  key_metadata: z.object({ credits_consumed: z.number().nonnegative() }).optional(),
});

export class SdkContextGateway implements ContextGateway {
  private readonly client: ContextDev;

  constructor(config: ApiConfig) {
    this.client = new ContextDev({
      apiKey: config.CONTEXT_DEV_API_KEY,
      timeout: 65_000,
      maxRetries: 0,
    });
  }

  private async unwrap<T>(
    request: Promise<{ data: T; response: Response }>,
  ): Promise<GatewayResponse<T>> {
    const { data, response } = await request;
    const metadata = creditMetadataSchema.safeParse(data);
    const raw = response.headers.get('x-credits-used');
    const headerCredits = raw === null ? NaN : Number(raw);
    return {
      data,
      creditsUsed:
        Number.isFinite(headerCredits) && headerCredits >= 0
          ? headerCredits
          : metadata.success
            ? (metadata.data.key_metadata?.credits_consumed ?? null)
            : null,
    };
  }

  async searchWeb(query: string) {
    const result = await this.unwrap(
      this.client.web.search({ query, numResults: 10 }).withResponse(),
    );
    return {
      ...result,
      data: result.data.results.map(({ title, url, description }) => ({ title, url, description })),
    };
  }

  async scrapePage(url: string, options: ScrapeOptions) {
    const result = await this.unwrap(
      this.client.web
        .scrape({
          url,
          formats: {
            markdown: true,
            json: Boolean(options.jsonSchema),
            screenshot: options.screenshot ?? true,
          },
          ...(options.jsonSchema
            ? {
                jsonParams: {
                  schema: options.jsonSchema,
                  instructions:
                    'Extract only facts present on the page; do not infer missing values.',
                },
              }
            : {}),
          screenshotParams: { area: 'fullPage', format: 'png' },
          maxAgeMs: options.forceFresh ? 0 : 300_000,
          sharedParams: { mainContentOnly: true },
          timeoutOpts: { milliseconds: 60_000 },
        })
        .withResponse(),
    );
    const page = result.data;
    if (!page.markdown.success || page.markdown.data === null)
      throw new AppError('Context.dev did not return readable page content', 502, 'SCRAPE_FAILED');
    const warnings: string[] = [];
    if (options.jsonSchema && !page.json.success) warnings.push('JSON extraction was unavailable');
    if ((options.screenshot ?? true) && !page.screenshot.success)
      warnings.push('Screenshot capture was unavailable');
    return {
      creditsUsed: result.creditsUsed,
      data: {
        url: page.url,
        markdown: page.markdown.data,
        extractedJson: page.json.success ? toJson(page.json.data) : null,
        screenshotUrl: null,
        screenshotDataUrl: page.screenshot.success ? page.screenshot.data : null,
        warnings,
      },
    };
  }

  async mapSite(url: string) {
    const result = await this.unwrap(
      this.client.web.mapUrls({ domain: new URL(url).hostname, maxLinks: 100 }).withResponse(),
    );
    return { ...result, data: result.data.urls.map((page) => page.url) };
  }

  async getBrand(url: string) {
    const result = await this.unwrap(
      this.client.brand
        .retrieve({ type: 'by_domain', domain: new URL(url).hostname })
        .withResponse(),
    );
    return {
      ...result,
      data: {
        name: result.data.brand.title ?? new URL(url).hostname,
        description: result.data.brand.description ?? '',
        brand: toJson(result.data.brand),
      },
    };
  }

  async createMonitor(input: MonitorInput) {
    // Official SDK method; never automatically retry this state-changing operation.
    const result = await this.unwrap(
      this.client.monitors
        .create({
          name: input.name,
          mode: 'web',
          target: { type: 'page', url: input.url },
          change_detection: { type: 'exact' },
          schedule: { type: 'interval', frequency: 6, unit: 'hours' },
          webhook: { url: input.webhookUrl, events: ['change.detected'], retry: {} },
        })
        .withResponse(),
    );
    return { ...result, data: { id: result.data.id, secret: result.data.webhook?.secret ?? null } };
  }

  async answerQuestion(question: string) {
    const result = await this.unwrap(
      this.client.web
        .answers({ task: question, json_format: { answer: '' }, mode: 'fast' })
        .withResponse(),
    );
    const parsed = z.object({ answer: z.string() }).safeParse(result.data.json_content);
    if (!parsed.success)
      throw new AppError(
        'Context.dev returned an invalid research answer',
        502,
        'INVALID_RESEARCH',
      );
    return { ...result, data: { answer: parsed.data.answer, sources: result.data.sources } };
  }

  async deleteMonitor(id: string) {
    try {
      const result = await this.unwrap(this.client.monitors.delete(id).withResponse());
      return { creditsUsed: result.creditsUsed, data: null };
    } catch (error) {
      if (errorStatus(error) === 404) return { creditsUsed: null, data: null };
      throw error;
    }
  }

  async setMonitorActive(id: string, active: boolean) {
    const result = await this.unwrap(
      this.client.monitors.update(id, { status: active ? 'active' : 'paused' }).withResponse(),
    );
    return { creditsUsed: result.creditsUsed, data: null };
  }
}
