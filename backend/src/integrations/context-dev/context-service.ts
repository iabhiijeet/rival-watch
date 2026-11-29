import { createHash } from 'node:crypto';

import type { ApiConfig } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { errorStatus } from '../../llm/fallback.js';
import type { Repositories } from '../../repositories/index.js';
import { toJson } from '../../repositories/serialize.js';
import type { AgentEventBus, TraceContext } from '../../services/event-bus.js';
import { AppError } from '../../utils/app-error.js';
import type { ScreenshotStorage } from './screenshot-storage.js';
import {
  type ContextGateway,
  type GatewayResponse,
  type MonitorInput,
  type ScrapeOptions,
  type ScrapeResult,
  scrapeResultSchema,
} from './types.js';

const MAX_CALL_ATTEMPTS = 4;

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function retryableStatus(status: number | undefined) {
  return status === 429 || (status !== undefined && status >= 500);
}

function transportErrorCode(value: unknown): string | undefined {
  let current = value;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    if (
      'code' in current &&
      typeof current.code === 'string' &&
      ['EACCES', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNRESET'].includes(current.code)
    )
      return current.code;
    current = 'cause' in current ? current.cause : undefined;
  }
  return undefined;
}

export class ContextService {
  private readonly inflight = new Map<string, Promise<ScrapeResult>>();

  constructor(
    private readonly config: ApiConfig,
    private readonly gateway: ContextGateway,
    private readonly repositories: {
      usage: Pick<Repositories['usage'], 'append'>;
      cache: Pick<Repositories['cache'], 'get' | 'put'>;
    },
    private readonly screenshots: Pick<ScreenshotStorage, 'save'>,
    private readonly events: Pick<AgentEventBus, 'publish'>,
  ) {}

  private async call<T>(
    operation: string,
    work: () => Promise<GatewayResponse<T>>,
    context?: TraceContext,
  ): Promise<T> {
    if (context)
      await this.events.publish(context, 'tool.called', `Context.dev ${operation}`, {
        mocked: this.config.MOCK_CONTEXT,
      });
    const start = Date.now();
    let result: GatewayResponse<T> | null = null;
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_CALL_ATTEMPTS; attempt += 1) {
      try {
        result = await work();
        break;
      } catch (error) {
        lastError = error;
        const status = errorStatus(error);
        if (!retryableStatus(status) || attempt === MAX_CALL_ATTEMPTS) break;
        await delay(1000 * 4 ** (attempt - 1));
      }
    }
    if (!result) {
      await this.repositories.usage.append({
        operation,
        creditsUsed: null,
        mocked: this.config.MOCK_CONTEXT,
        cached: false,
        success: false,
        durationMs: Date.now() - start,
      });
      const status = errorStatus(lastError);
      const transport = transportErrorCode(lastError);
      logger.warn(
        { operation, runId: context?.runId, status, transport, attempts: MAX_CALL_ATTEMPTS },
        'Context.dev operation failed',
      );
      throw new AppError(
        `Context.dev ${operation} failed${status ? ` (HTTP ${status})` : transport ? ` (${transport})` : ''}`,
        502,
        'CONTEXT_UNAVAILABLE',
      );
    }
    await this.repositories.usage.append({
      operation,
      creditsUsed: result.creditsUsed,
      mocked: this.config.MOCK_CONTEXT,
      cached: false,
      success: true,
      durationMs: Date.now() - start,
    });
    return result.data;
  }

  private async cacheHit(context?: TraceContext) {
    await this.repositories.usage.append({
      operation: 'scrapePage',
      creditsUsed: 0,
      mocked: this.config.MOCK_CONTEXT,
      cached: true,
      success: true,
      durationMs: 0,
    });
    if (context)
      await this.events.publish(context, 'tool.called', 'Reusing cached scrape', {
        cached: true,
        creditsUsed: 0,
      });
  }

  async scrapePage(
    url: string,
    options: ScrapeOptions = {},
    context?: TraceContext,
  ): Promise<ScrapeResult> {
    const key = createHash('sha256')
      .update(
        JSON.stringify({
          url,
          jsonSchema: options.jsonSchema ?? null,
          screenshot: options.screenshot ?? true,
          mocked: this.config.MOCK_CONTEXT,
        }),
      )
      .digest('hex');
    if (!options.forceFresh) {
      const cached = scrapeResultSchema.safeParse(await this.repositories.cache.get(key));
      if (cached.success) {
        await this.cacheHit(context);
        return cached.data;
      }
      const pending = this.inflight.get(key);
      if (pending) {
        const result = await pending;
        await this.cacheHit(context);
        return result;
      }
    }
    const request = async () => {
      const scraped = await this.call(
        'scrapePage',
        () => this.gateway.scrapePage(url, options),
        context,
      );
      const screenshotUrl = scraped.screenshotDataUrl
        ? await this.screenshots.save(scraped.screenshotDataUrl)
        : scraped.screenshotUrl;
      const result = scrapeResultSchema.parse({ ...scraped, screenshotUrl });
      await this.repositories.cache.put(key, toJson(result), this.config.SCRAPE_CACHE_TTL_MS);
      return result;
    };
    const pending = request();
    if (!options.forceFresh) this.inflight.set(key, pending);
    try {
      return await pending;
    } finally {
      if (this.inflight.get(key) === pending) this.inflight.delete(key);
    }
  }

  searchWeb(query: string, context?: TraceContext) {
    return this.call('searchWeb', () => this.gateway.searchWeb(query), context);
  }
  mapSite(url: string, context?: TraceContext) {
    return this.call('mapSite', () => this.gateway.mapSite(url), context);
  }
  getBrand(url: string, context?: TraceContext) {
    return this.call('getBrand', () => this.gateway.getBrand(url), context);
  }
  createMonitor(input: MonitorInput, context?: TraceContext) {
    return this.call('createMonitor', () => this.gateway.createMonitor(input), context);
  }
  deleteMonitor(id: string) {
    return this.call('deleteMonitor', () => this.gateway.deleteMonitor(id));
  }
  setMonitorActive(id: string, active: boolean) {
    return this.call('setMonitorActive', () => this.gateway.setMonitorActive(id, active));
  }
  answerQuestion(question: string, context?: TraceContext) {
    return this.call('answerQuestion', () => this.gateway.answerQuestion(question), context);
  }
}
