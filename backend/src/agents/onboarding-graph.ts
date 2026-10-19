import { Annotation, END, START, StateGraph } from '@langchain/langgraph';

import type { ApiConfig } from '../config/env.js';
import type { ContextService } from '../integrations/context-dev/context-service.js';
import type { LlmService } from '../llm/llm-service.js';
import type { Repositories } from '../repositories/index.js';
import { type AgentEventBus, traceNode } from '../services/event-bus.js';
import type { MonitoringService } from '../services/monitoring-service.js';
import {
  type Company,
  type DiscoveredCompetitors,
  discoveredCompetitorsSchema,
  type PageKind,
} from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

const OnboardingState = Annotation.Root({
  runId: Annotation<string>(),
  websiteUrl: Annotation<string>(),
  company: Annotation<Company>(),
  discovered: Annotation<DiscoveredCompetitors>(),
  competitorIds: Annotation<string[]>(),
  pageIds: Annotation<string[]>(),
  discoverOnly: Annotation<boolean>(),
  selected: Annotation<DiscoveredCompetitors['competitors'] | undefined>(),
});
type OnboardingStateType = typeof OnboardingState.State;

export function pageKindForUrl(url: string): PageKind {
  const path = new URL(url).pathname.toLowerCase();
  if (/pricing|plans/.test(path)) return 'pricing';
  if (/changelog|release-notes|updates/.test(path)) return 'changelog';
  if (/careers|jobs/.test(path)) return 'careers';
  return 'other';
}

export function createOnboardingGraph(deps: {
  config: ApiConfig;
  repositories: Repositories;
  context: ContextService;
  llm: LlmService;
  events: AgentEventBus;
  monitoring: MonitoringService;
}) {
  const { repositories: repo, context, events } = deps;
  const trace = (state: OnboardingStateType, node: string) => ({ runId: state.runId, node });
  const node =
    (name: string, work: (state: OnboardingStateType) => Promise<Partial<OnboardingStateType>>) =>
    (state: OnboardingStateType) =>
      traceNode(events, trace(state, name), () => work(state));

  return new StateGraph(OnboardingState)
    .addNode(
      'getBrand',
      node('getBrand', async (state) => {
        const websiteUrl = new URL(state.websiteUrl).origin;
        const brand = await context.getBrand(websiteUrl, trace(state, 'getBrand'));
        const description =
          brand.description ||
          (
            await context.answerQuestion(
              `What does the company at ${websiteUrl} sell, and to whom?`,
              trace(state, 'getBrand'),
            )
          ).answer;
        const company = await repo.companies.upsert({
          name: brand.name,
          websiteUrl,
          description,
          brand: brand.brand,
        });
        return { company, competitorIds: [], pageIds: [] };
      }),
    )
    .addNode(
      'discoverCompetitors',
      node('discoverCompetitors', async (state) => {
        if (state.selected) return { discovered: { competitors: state.selected } };
        const search = await context.searchWeb(
          `Official websites of direct competitors and alternatives to ${state.company.name}: ${state.company.description}`,
          trace(state, 'discoverCompetitors'),
        );
        const candidates = [
          ...new Map(search.map((result) => [new URL(result.url).origin, result])).values(),
        ]
          .filter((item) => new URL(item.url).origin !== state.company.websiteUrl)
          .map((item) => ({
            name: item.title.slice(0, 200),
            websiteUrl: new URL(item.url).origin,
            description: item.description,
          }));
        const discovered = await deps.llm.structured(
          discoveredCompetitorsSchema,
          'Identify 3 to 5 direct competitors. Only use official website origins found in the search results. Exclude our company and duplicate domains.',
          { company: state.company, search },
          { competitors: candidates.slice(0, 5) },
          trace(state, 'discoverCompetitors'),
        );
        const origins = new Set(candidates.map((item) => new URL(item.websiteUrl).origin));
        const unique = new Map(
          discovered.competitors.map((item) => [
            new URL(item.websiteUrl).origin,
            { ...item, websiteUrl: new URL(item.websiteUrl).origin },
          ]),
        );
        if (unique.size < 3 || [...unique.keys()].some((origin) => !origins.has(origin))) {
          throw new AppError(
            'Competitor discovery lacked three distinct sourced websites',
            422,
            'INSUFFICIENT_EVIDENCE',
          );
        }
        return { discovered: { competitors: [...unique.values()] } };
      }),
    )
    .addNode(
      'capturePages',
      node('capturePages', async (state) => {
        const competitorIds: string[] = [];
        const pageIds: string[] = [];
        for (const candidate of state.discovered.competitors) {
          const competitor = await repo.competitors.upsert({
            ...candidate,
            companyId: state.company.id,
          });
          competitorIds.push(competitor.id);
          const traceContext = { ...trace(state, 'capturePages'), competitorId: competitor.id };
          const brand = await context.getBrand(candidate.websiteUrl, traceContext);
          await repo.competitors.setBrand(competitor.id, brand.brand);
          const mapped = await context.mapSite(candidate.websiteUrl, traceContext);
          const selected = new Map<PageKind, string>();
          for (const url of mapped) {
            if (new URL(url).origin !== candidate.websiteUrl) continue;
            const kind = pageKindForUrl(url);
            if (kind !== 'other' && !selected.has(kind)) selected.set(kind, url);
          }
          for (const [kind, url] of selected) {
            const page = await repo.pages.upsert({
              competitorId: competitor.id,
              url,
              kind,
              enabled: true,
            });
            const scraped = await context.scrapePage(
              url,
              {
                screenshot: true,
                jsonSchema: {
                  type: 'object',
                  properties: { title: { type: 'string' }, summary: { type: 'string' } },
                },
              },
              traceContext,
            );
            if (!(await repo.snapshots.latest(page.id)))
              await repo.snapshots.create({
                pageId: page.id,
                competitorId: competitor.id,
                sourceUrl: url,
                content: scraped.markdown,
                extractedJson: scraped.extractedJson,
                screenshotUrl: scraped.screenshotUrl,
              });
            if (deps.config.MOCK_CONTEXT || deps.config.CONTEXT_WEBHOOK_URL)
              await deps.monitoring.ensureMonitor(page, traceContext);
            pageIds.push(page.id);
          }
          await events.publish(traceContext, 'result', 'Stored discovered competitor pages', {
            kinds: [...selected.keys()],
            missingKinds: ['pricing', 'changelog', 'careers'].filter(
              (kind) => !selected.has(kind as PageKind),
            ),
          });
        }
        return { competitorIds, pageIds };
      }),
    )
    .addEdge(START, 'getBrand')
    .addEdge('getBrand', 'discoverCompetitors')
    .addConditionalEdges(
      'discoverCompetitors',
      (state) => (state.discoverOnly ? END : 'capturePages'),
      [END, 'capturePages'],
    )
    .addEdge('capturePages', END)
    .compile();
}
