import type {
  ChatRequest,
  ChatStreamEvent,
  CompetitorCreate,
  CompetitorUpdate,
  TrackedPageCreate,
} from '@rivalwatch/shared';
import { onboardingResultSchema } from '@rivalwatch/shared';

import type { ChatAgent } from '../agents/chat-agent.js';
import type { Repositories } from '../repositories/index.js';
import { toJson } from '../repositories/serialize.js';
import { AppError } from '../utils/app-error.js';
import type { AgentEventBus } from './event-bus.js';
import type { JobService } from './job-service.js';
import type { MonitoringService } from './monitoring-service.js';

export class IntelligenceService {
  constructor(
    private readonly repositories: Repositories,
    private readonly jobs: JobService,
    private readonly chatAgent: ChatAgent,
    private readonly monitoring: MonitoringService,
    private readonly events: AgentEventBus,
  ) {}

  async competitor(id: string) {
    const value = await this.repositories.competitors.get(id);
    if (!value) throw new AppError('Competitor not found', 404, 'NOT_FOUND');
    return value;
  }

  async createCompetitor(input: CompetitorCreate) {
    if (!(await this.repositories.companies.get(input.companyId)))
      throw new AppError('Company not found; run onboarding first', 404, 'NOT_FOUND');
    return this.repositories.competitors.create({
      ...input,
      websiteUrl: new URL(input.websiteUrl).origin,
    });
  }

  async updateCompetitor(id: string, input: CompetitorUpdate) {
    await this.competitor(id);
    return this.repositories.competitors.update(id, input);
  }

  async deleteCompetitor(id: string) {
    await this.competitor(id);
    let offset = 0;
    while (true) {
      const pages = await this.repositories.pages.list(id, 100, offset);
      for (const page of pages) await this.monitoring.removeMonitor(page);
      if (pages.length < 100) break;
      offset += pages.length;
    }
    await this.repositories.competitors.delete(id);
  }

  async page(id: string) {
    const value = await this.repositories.pages.get(id);
    if (!value) throw new AppError('Tracked page not found', 404, 'NOT_FOUND');
    return value;
  }

  async createPage(input: TrackedPageCreate) {
    if (input.createMonitor && !input.enabled)
      throw new AppError('Enable the page before creating a monitor', 400, 'PAGE_DISABLED');
    const competitor = await this.competitor(input.competitorId);
    if (new URL(input.url).origin !== new URL(competitor.websiteUrl).origin)
      throw new AppError(
        'Tracked pages must belong to the competitor website origin',
        400,
        'INVALID_PAGE_ORIGIN',
      );
    const { createMonitor, ...data } = input;
    const page = await this.repositories.pages.upsert(data);
    return createMonitor ? this.monitoring.ensureMonitor(page) : page;
  }

  async updatePage(id: string, enabled: boolean) {
    const page = await this.page(id);
    await this.monitoring.setActive(page, enabled);
    return this.repositories.pages.update(id, enabled);
  }

  async deletePage(id: string) {
    const page = await this.page(id);
    await this.monitoring.removeMonitor(page);
    await this.repositories.pages.delete(id);
  }

  async checkNow(pageId: string) {
    const page = await this.page(pageId);
    if (!page.enabled) throw new AppError('Tracked page is disabled', 409, 'PAGE_DISABLED');
    return (await this.jobs.enqueue({ kind: 'analysis', pageId })).run;
  }

  async run(id: string) {
    const run = await this.repositories.runs.get(id);
    if (!run) throw new AppError('Agent run not found', 404, 'NOT_FOUND');
    return run;
  }
  async confirmOnboarding(runId: string, websiteUrls: string[]) {
    const run = await this.run(runId);
    if (run.kind !== 'onboarding' || run.status !== 'completed')
      throw new AppError(
        'Complete discovery before confirming competitors',
        409,
        'DISCOVERY_PENDING',
      );
    const parsed = onboardingResultSchema.safeParse(run.result);
    if (!parsed.success || !parsed.data.discoverOnly)
      throw new AppError('Confirm a completed discovery run', 409, 'INVALID_DISCOVERY');
    const result = parsed.data;
    const selected = result.suggestions.filter((item) => websiteUrls.includes(item.websiteUrl));
    if (new Set(websiteUrls).size !== websiteUrls.length || selected.length !== websiteUrls.length)
      throw new AppError('Select competitors from this discovery run', 400, 'INVALID_SELECTION');
    return (
      await this.jobs.enqueue({
        kind: 'onboarding',
        websiteUrl: result.company.websiteUrl,
        discoverOnly: false,
        selected,
      })
    ).run;
  }

  companies() {
    return this.repositories.companies.list();
  }
  competitors(companyId?: string, limit = 50, offset = 0) {
    return this.repositories.competitors.list(companyId, limit, offset);
  }
  pages(competitorId?: string, limit = 50, offset = 0) {
    return this.repositories.pages.list(competitorId, limit, offset);
  }
  changes(input: Parameters<Repositories['changes']['list']>[0]) {
    return this.repositories.changes.list(input);
  }
  battlecards(competitorId?: string, limit = 50, offset = 0) {
    return this.repositories.battlecards.list(competitorId, limit, offset);
  }
  usage() {
    return this.repositories.usage.summary();
  }
  async snapshots(pageId: string, limit: number, offset: number) {
    await this.page(pageId);
    return this.repositories.snapshots.list(pageId, limit, offset);
  }

  async chat(request: ChatRequest, emit?: (event: ChatStreamEvent) => void) {
    if (request.competitorId) await this.competitor(request.competitorId);
    const { run } = await this.repositories.runs.create({
      kind: 'chat',
      input: toJson(request),
      status: 'running',
    });
    const trace = { runId: run.id, node: 'run' };
    try {
      await this.events.publish(trace, 'run.started', 'Chat started');
      const answer = await this.chatAgent.answer(run.id, request, emit);
      await this.repositories.runs.complete(run.id, { answer });
      await this.events.publish(trace, 'run.completed', 'Chat completed');
      return { runId: run.id, answer };
    } catch (error) {
      await this.repositories.runs.fail(run.id);
      await this.events.publish(trace, 'run.failed', 'Chat failed');
      throw error;
    }
  }
}
