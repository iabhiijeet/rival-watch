import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import type { ContextService } from '../integrations/context-dev/context-service.js';
import type { SearchResult } from '../integrations/context-dev/types.js';
import type { LlmService } from '../llm/llm-service.js';
import type { AgentRunRepository } from '../repositories/agent-run-repository.js';
import { toJson } from '../repositories/serialize.js';
import type { SharkTankRepository } from '../repositories/shark-tank-repository.js';
import {
  httpUrlSchema,
  type SharkTankQuery,
  type SharkTankScenario,
  sharkTankScenarioSchema,
  type StartupCompetitor,
  startupCompetitorsSchema,
} from '../shared/index.js';
import { AppError } from '../utils/app-error.js';
import type { AgentEventBus, TraceContext } from './event-bus.js';

const COMPETITOR_CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const researchSchema = z.array(
  z.object({
    name: z.string().trim().min(1).max(200),
    website: httpUrlSchema,
    reason: z.string().trim().min(1).max(500),
  }),
);

function originOf(value: string) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function parseResearchAnswer(answer: string) {
  const json = answer
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/, '')
    .trim();
  const start = json.indexOf('[');
  const end = json.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  const parsed = researchSchema.safeParse(JSON.parse(json.slice(start, end + 1)));
  return parsed.success ? parsed.data : null;
}

function parseScenarioAnswer(answer: string): SharkTankScenario | null {
  const json = answer
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/, '')
    .trim();
  const start = json.indexOf('{');
  const end = json.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const raw: unknown = JSON.parse(json.slice(start, end + 1));
    const normalized =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? {
            ...(raw as Record<string, unknown>),
            sources: Array.isArray((raw as { sources?: unknown }).sources)
              ? (raw as { sources: unknown[] }).sources.map((source) =>
                  typeof source === 'string' ? { title: source, url: source } : source,
                )
              : (raw as { sources?: unknown }).sources,
          }
        : raw;
    const parsed = sharkTankScenarioSchema.safeParse(normalized);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function sourcedScenario(
  scenario: SharkTankScenario,
  allowedOrigins: Set<string>,
): SharkTankScenario | null {
  const sources = scenario.sources
    .filter((source) => {
      const origin = originOf(source.url);
      return origin !== null && allowedOrigins.has(origin);
    })
    .slice(0, 5);
  return sources.length === 0 ? null : { ...scenario, sources };
}

/** A sourced but deliberately conservative result for when structured research is unavailable. */
function conservativeScenario(
  startupName: string,
  search: SearchResult[],
  answer?: string,
  answerSources: string[] = [],
): SharkTankScenario {
  const sources = [
    ...answerSources.flatMap((url) => {
      const parsed = httpUrlSchema.safeParse(url);
      return parsed.success ? [{ title: url.slice(0, 200), url: parsed.data }] : [];
    }),
    ...search.map((result) => ({
      title: result.title.slice(0, 200),
      url: result.url,
    })),
  ];
  const uniqueSources = [...new Map(sources.map((source) => [source.url, source])).values()].slice(
    0,
    5,
  );
  const evidence = search
    .slice(0, 3)
    .map((result) => `${result.title}: ${result.description}`)
    .join(' ')
    .slice(0, 600);
  const summary = answer?.trim()
    ? answer.trim().slice(0, 1200)
    : `Live web search results were found for ${startupName}. Automated research ranking was unavailable, so no valuation is inferred. ${evidence}`.trim();
  return {
    operatingStatus: 'Unknown',
    currentValuation: null,
    valuationAsOf: null,
    latestFunding: null,
    revenueOrScale: null,
    summary: summary.slice(0, 1200),
    sources: uniqueSources,
  };
}

export class SharkTankService {
  constructor(
    private readonly repository: SharkTankRepository,
    private readonly runs: AgentRunRepository,
    private readonly context: ContextService,
    private readonly llm: LlmService,
    private readonly events: AgentEventBus,
  ) {}

  list(input: SharkTankQuery) {
    return this.repository.list(input);
  }

  summary() {
    return this.repository.summary();
  }

  async get(id: string) {
    const startup = await this.repository.get(id);
    if (!startup) throw new AppError('Startup not found', 404, 'NOT_FOUND');
    return startup;
  }

  async discoverCompetitors(id: string) {
    const startup = await this.get(id);
    const generatedAt = startup.competitorsGeneratedAt;
    if (
      startup.discoveredCompetitors.length > 0 &&
      generatedAt &&
      Date.now() - Date.parse(generatedAt) < COMPETITOR_CACHE_MS
    ) {
      return { competitors: startup.discoveredCompetitors, generatedAt };
    }

    const trace: TraceContext = { runId: randomUUID(), node: 'sharkTankCompetitors' };
    await this.runs.create({
      id: trace.runId,
      kind: 'chat',
      status: 'running',
      input: toJson({ operation: 'discoverCompetitors', startupId: id }),
    });

    try {
      const description = startup.businessDescription
        ? `: ${startup.businessDescription}`
        : startup.industry
          ? ` in ${startup.industry}`
          : '';
      const query = `Official websites of direct competitors and alternatives to ${startup.startupName}${description}`;
      const search = await this.context.searchWeb(query, trace);

      let ownOrigin = '';
      try {
        if (startup.companyWebsite) ownOrigin = new URL(startup.companyWebsite).origin;
      } catch {
        // An invalid source URL should not block discovery.
      }
      const candidates = [
        ...new Map(search.map((result) => [new URL(result.url).origin, result] as const)).values(),
      ]
        .filter((result) => new URL(result.url).origin !== ownOrigin)
        .map((result) => ({
          name: result.title.slice(0, 200),
          websiteUrl: new URL(result.url).origin,
          description: result.description,
          sourceUrl: result.url,
        }));

      let discovered: { competitors: StartupCompetitor[] };
      const allowedOrigins = new Set(candidates.map((item) => item.websiteUrl));
      try {
        discovered = await this.llm.structured(
          startupCompetitorsSchema,
          'Identify 3 to 5 direct competitors. Only use official website origins found in the search results. Exclude the startup website and duplicate domains. Give a short reason grounded in the search evidence and use a supplied result URL as sourceUrl.',
          { startup, search },
          {
            competitors: candidates.slice(0, 5).map((candidate) => ({
              name: candidate.name,
              websiteUrl: candidate.websiteUrl,
              description: candidate.description,
              reason: 'Found in web search results for this startup.',
              sourceUrl: candidate.sourceUrl,
            })),
          },
          trace,
        );
      } catch (error) {
        if (!(error instanceof AppError && error.code === 'LLM_UNAVAILABLE')) throw error;
        await this.events.publish(
          trace,
          'retry',
          'LLM unavailable; using Context.dev research fallback',
          { reason: error.code },
        );

        let researchCompetitors: StartupCompetitor[] = [];
        try {
          const research = await this.context.answerQuestion(
            `Identify 3 to 5 direct competitors to ${startup.startupName}${description}. Exclude ${startup.companyWebsite ?? 'the startup website'}. Return a JSON array only with fields name, website, and reason. Use official competitor websites and do not invent facts.`,
            trace,
          );
          const items = parseResearchAnswer(research.answer) ?? [];
          for (const source of research.sources) {
            const origin = originOf(source);
            if (origin) allowedOrigins.add(origin);
          }
          researchCompetitors = items.flatMap((item) => {
            const origin = originOf(item.website);
            if (!origin || origin === ownOrigin) return [];
            const source = research.sources.find(
              (candidateSource) => originOf(candidateSource) === origin,
            );
            const sourceUrl = source ? httpUrlSchema.safeParse(source).data : undefined;
            return [
              {
                name: item.name,
                websiteUrl: origin,
                description: item.reason,
                reason: item.reason,
                ...(sourceUrl ? { sourceUrl } : {}),
              },
            ];
          });
        } catch {
          await this.events.publish(
            trace,
            'retry',
            'Context.dev research unavailable; using raw search results',
          );
        }

        if (researchCompetitors.length === 0) {
          researchCompetitors = candidates.slice(0, 5).map((candidate) => ({
            name: candidate.name,
            websiteUrl: candidate.websiteUrl,
            description: candidate.description,
            reason:
              'Found in live web search results. Ranking was unavailable, so this is an unranked evidence candidate.',
            sourceUrl: candidate.sourceUrl,
          }));
        }
        for (const competitor of researchCompetitors) allowedOrigins.add(competitor.websiteUrl);
        discovered = { competitors: researchCompetitors };
      }

      const unique = new Map(
        discovered.competitors.map((item) => {
          const origin = new URL(item.websiteUrl).origin;
          return [origin, { ...item, websiteUrl: origin } satisfies StartupCompetitor];
        }),
      );
      if (unique.size < 3 || [...unique.keys()].some((origin) => !allowedOrigins.has(origin))) {
        throw new AppError(
          'Competitor discovery lacked three distinct sourced websites',
          422,
          'INSUFFICIENT_EVIDENCE',
        );
      }

      const competitors = [...unique.values()];
      const createdAt = new Date();
      const result = { competitors, generatedAt: createdAt.toISOString() };
      await this.repository.saveCompetitors(id, competitors, createdAt);
      await this.runs.complete(trace.runId, toJson(result));
      await this.events.publish(trace, 'result', 'Stored competitors for Shark Tank startup', {
        startupId: id,
        count: competitors.length,
      });
      return result;
    } catch (error) {
      await this.runs.fail(trace.runId).catch(() => undefined);
      throw error;
    }
  }

  async researchScenario(id: string, force = false) {
    const startup = await this.get(id);
    const generatedAt = startup.currentScenarioGeneratedAt;
    if (
      !force &&
      startup.currentScenario &&
      generatedAt &&
      Date.now() - Date.parse(generatedAt) < COMPETITOR_CACHE_MS
    ) {
      return { scenario: startup.currentScenario, generatedAt };
    }

    const trace: TraceContext = { runId: randomUUID(), node: 'sharkTankScenario' };
    await this.runs.create({
      id: trace.runId,
      kind: 'chat',
      status: 'running',
      input: toJson({ operation: 'researchScenario', startupId: id, force }),
    });

    try {
      const description = startup.businessDescription
        ? `: ${startup.businessDescription}`
        : startup.industry
          ? ` in ${startup.industry}`
          : '';
      const search = await this.context.searchWeb(
        `${startup.startupName}${description} current valuation funding status news 2025 2026`,
        trace,
      );
      const allowedOrigins = new Set(
        search
          .map((result) => originOf(result.url))
          .filter((origin): origin is string => origin !== null),
      );
      let scenario: SharkTankScenario | null = null;

      try {
        const research = await this.context.answerQuestion(
          `Research ${startup.startupName}${description}. As of ${new Date().toISOString().slice(0, 10)}, report current operating status, latest publicly reported valuation, valuation date, latest funding, and revenue or scale. Return a JSON object only with keys operatingStatus (Operating, Shutdown, Acquired, or Unknown), currentValuation (string or null), valuationAsOf (string or null), latestFunding (string or null), revenueOrScale (string or null), summary (at most three sentences), sources (array of at most five objects with title and url). Never estimate or invent a valuation; use null when none is publicly reported.`,
          trace,
        );
        for (const source of research.sources) {
          const origin = originOf(source);
          if (origin) allowedOrigins.add(origin);
        }
        const parsed = parseScenarioAnswer(research.answer);
        scenario = parsed ? sourcedScenario(parsed, allowedOrigins) : null;
        if (!scenario) {
          scenario = sourcedScenario(
            conservativeScenario(
              startup.startupName,
              search,
              parsed ? undefined : research.answer,
              research.sources,
            ),
            allowedOrigins,
          );
        }
      } catch (error) {
        await this.events.publish(
          trace,
          'retry',
          'Context.dev research answer unavailable; trying LLM with search evidence',
          { reason: error instanceof Error ? error.message : 'unknown' },
        );
        try {
          const fallback = await this.llm.structured(
            sharkTankScenarioSchema,
            'Summarize only the supplied search evidence. Never invent a valuation; use null when no current valuation is reported.',
            { startup, search },
            {
              operatingStatus: 'Unknown',
              currentValuation: null,
              valuationAsOf: null,
              latestFunding: null,
              revenueOrScale: null,
              summary: 'Search results were found, but no current valuation was confirmed.',
              sources: search.slice(0, 5).map((result) => ({
                title: result.title.slice(0, 200),
                url: result.url,
              })),
            },
            trace,
          );
          scenario = sourcedScenario(fallback, allowedOrigins);
        } catch (llmError) {
          await this.events.publish(
            trace,
            'retry',
            'LLM unavailable; using sourced search evidence without inferred valuation',
            { reason: llmError instanceof Error ? llmError.message : 'unknown' },
          );
          scenario = sourcedScenario(
            conservativeScenario(startup.startupName, search),
            allowedOrigins,
          );
        }
      }

      if (!scenario)
        throw new AppError(
          'Current scenario lacked at least one usable web source',
          422,
          'INSUFFICIENT_EVIDENCE',
        );

      const createdAt = new Date();
      const result = { scenario, generatedAt: createdAt.toISOString() };
      await this.repository.saveScenario(id, scenario, createdAt);
      await this.runs.complete(trace.runId, toJson(result));
      await this.events.publish(trace, 'result', 'Stored current scenario for Shark Tank startup', {
        startupId: id,
        status: scenario.operatingStatus,
      });
      return result;
    } catch (error) {
      await this.runs.fail(trace.runId).catch(() => undefined);
      throw error;
    }
  }
}
