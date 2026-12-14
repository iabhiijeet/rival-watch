import { createChangeAnalysisGraph } from '../agents/change-analysis-graph.js';
import { ChatAgent } from '../agents/chat-agent.js';
import { createOnboardingGraph } from '../agents/onboarding-graph.js';
import { ContextService } from '../integrations/context-dev/context-service.js';
import { MockContextGateway } from '../integrations/context-dev/mock-gateway.js';
import { ScreenshotStorage } from '../integrations/context-dev/screenshot-storage.js';
import { SdkContextGateway } from '../integrations/context-dev/sdk-gateway.js';
import { SlackNotifier } from '../integrations/slack-notifier.js';
import { ZenRowsGateway } from '../integrations/zenrows/zenrows-gateway.js';
import { ZenRowsService } from '../integrations/zenrows/zenrows-service.js';
import { LlmService } from '../llm/llm-service.js';
import { seedDemo } from '../repositories/demo-seed.js';
import { createRepositories } from '../repositories/index.js';
import { toJson } from '../repositories/serialize.js';
import {
  backfillSharkTankIdeaCategories,
  importSharkTankStartups,
} from '../repositories/shark-tank-import.js';
import { AlertService } from '../services/alert-service.js';
import { AuthService } from '../services/auth-service.js';
import { ClassificationService } from '../services/classification-service.js';
import { AgentEventBus } from '../services/event-bus.js';
import { EventStreamService } from '../services/event-stream-service.js';
import { InsightService } from '../services/insight-service.js';
import { IntelligenceService } from '../services/intelligence-service.js';
import { JobService } from '../services/job-service.js';
import { MonitoringService } from '../services/monitoring-service.js';
import { ScheduleService } from '../services/schedule-service.js';
import { SharkTankEnrichmentService } from '../services/shark-tank-enrichment-service.js';
import { SharkTankService } from '../services/shark-tank-service.js';
import { WebhookService } from '../services/webhook-service.js';
import { AppError } from '../utils/app-error.js';
import { createDatabase } from './database.js';
import type { ApiConfig } from './env.js';

const DB_INIT_ATTEMPTS = 4;

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function isTransientDbError(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const message = error instanceof Error ? error.message : String(error);
  return /EAI_AGAIN|ETIMEDOUT|ECONNRESET|EPIPE|P1001/.test(`${code} ${message}`);
}

async function withDbRetry<T>(work: () => Promise<T>) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= DB_INIT_ATTEMPTS; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      lastError = error;
      if (!isTransientDbError(error) || attempt === DB_INIT_ATTEMPTS) throw error;
      await delay(500 * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}

export function createRuntime(config: ApiConfig) {
  const db = createDatabase(config.DATABASE_URL);
  const auth = new AuthService(db);
  const repositories = createRepositories(db);
  const events = new AgentEventBus(repositories.events);
  const screenshots = new ScreenshotStorage(config.API_PUBLIC_URL);
  const mockGateway = config.MOCK_CONTEXT
    ? new MockContextGateway(config.API_PUBLIC_URL, async (url) => {
        const page = await repositories.pages.findByUrl(url);
        return page ? ((await repositories.snapshots.latest(page.id))?.content ?? null) : null;
      })
    : null;
  const llm = new LlmService(config, events);
  const zenRowsOptions = {
    jsRender: config.ZENROWS_JS_RENDER,
    timeoutMs: config.ZENROWS_TIMEOUT_MS,
  };
  const hasZenRows = Boolean(
    config.ZENROWS_API_KEY || config.ZENROWS_PROFILE_API_KEY || config.ZENROWS_COMPETITOR_API_KEY,
  );
  const agentZenRows = new ZenRowsService(config.ZENROWS_API_KEY, zenRowsOptions);
  const profileZenRows = new ZenRowsService(config.ZENROWS_PROFILE_API_KEY, zenRowsOptions);
  const competitorZenRows = new ZenRowsService(config.ZENROWS_COMPETITOR_API_KEY, zenRowsOptions);
  const sdkGateway = config.CONTEXT_DEV_API_KEY ? new SdkContextGateway(config) : undefined;
  // ZenRows is preferred for agent web research. When no ZenRows key is
  // configured, Context.dev is used for all agent work (including its own
  // answer synthesis), so research still works without LLM credits.
  const agentGateway = mockGateway
    ? mockGateway
    : hasZenRows
      ? new ZenRowsGateway(agentZenRows, llm, events, config, sdkGateway)
      : sdkGateway;
  if (!agentGateway)
    throw new AppError(
      'No web research gateway configured: set ZENROWS_API_KEY or CONTEXT_DEV_API_KEY',
      500,
      'RESEARCH_GATEWAY_MISSING',
    );
  const context = new ContextService(config, agentGateway, repositories, screenshots, events);
  const classifier = new ClassificationService(llm);
  const notifier = new SlackNotifier(config.SLACK_WEBHOOK_URL);
  const monitoring = new MonitoringService(config, context, repositories.pages);
  const chat = new ChatAgent(repositories, llm, events);
  const alerts = new AlertService(repositories);
  const changeGraph = createChangeAnalysisGraph({
    repositories,
    context,
    classifier,
    llm,
    events,
    notifier,
    alerts,
  });
  const onboardingGraph = createOnboardingGraph({
    config,
    repositories,
    context,
    llm,
    events,
    monitoring,
  });
  const jobs = new JobService(repositories.runs, events);
  const schedules = new ScheduleService(repositories, jobs);
  const insights = new InsightService(repositories);
  const sharkTank = new SharkTankService(
    repositories.sharkTank,
    repositories.runs,
    context,
    llm,
    events,
    competitorZenRows,
  );
  const sharkTankEnrichment = new SharkTankEnrichmentService(
    repositories.sharkTank,
    repositories.runs,
    context,
    llm,
    events,
    profileZenRows,
  );
  const intelligence = new IntelligenceService(repositories, jobs, chat, monitoring, events);
  const webhooks = new WebhookService(config, repositories.pages, jobs);
  const streams = new EventStreamService(events, repositories.events);

  jobs.setExecutor(async (runId, job) => {
    if (job.kind === 'onboarding') {
      const result = await onboardingGraph.invoke({
        runId,
        websiteUrl: job.websiteUrl,
        discoverOnly: job.discoverOnly,
        selected: job.selected,
      });
      if (!job.discoverOnly) {
        await alerts.ensureDefaultRule(result.company.id);
        for (const pageId of result.pageIds) await schedules.upsert(pageId, 1440);
      }
      return toJson({
        company: result.company,
        competitorIds: result.competitorIds,
        pageIds: result.pageIds,
        suggestions: result.discovered.competitors,
        discoverOnly: job.discoverOnly,
      });
    }
    let pageId = job.pageId;
    if (job.kind === 'demo') {
      if (!config.DEMO_MODE || !mockGateway)
        throw new AppError('Demo simulation is disabled', 403, 'DEMO_DISABLED');
      if (!pageId) {
        const pages = await repositories.pages.list(undefined, 100);
        pageId = pages.find((page) => page.kind === 'pricing' && page.enabled)?.id;
      }
      if (!pageId)
        throw new AppError('No demo pricing page exists; seed or onboard first', 404, 'NOT_FOUND');
      const page = await intelligence.page(pageId);
      const previous = await repositories.snapshots.latest(page.id);
      const oldContent = previous?.content ?? '# Pricing\nPro: $49/month';
      const changed = /\$(\d+(?:\.\d+)?)/.test(oldContent)
        ? oldContent.replace(
            /\$(\d+(?:\.\d+)?)/,
            (_match, amount: string) => `$${(Number(amount) * 0.8).toFixed(2)}`,
          )
        : `${oldContent}\nEnterprise plan launched with SOC 2 support.`;
      const existing = await repositories.snapshots.forRun(runId);
      mockGateway.setPage(page.url, existing?.content ?? job.content ?? changed);
    }
    if (!pageId) throw new AppError('A tracked page is required', 400, 'INVALID_JOB');
    const result = await changeGraph.invoke({ runId, pageId });
    return toJson({
      pageId,
      snapshotId: result.current.id,
      change: result.change,
      classification: result.classification,
      notification: result.notification,
    });
  });

  return {
    db,
    auth,
    repositories,
    events,
    context,
    jobs,
    intelligence,
    alerts,
    schedules,
    insights,
    sharkTank,
    sharkTankEnrichment,
    webhooks,
    streams,
    seedDemo: () => seedDemo(db, config.API_PUBLIC_URL),
    async start() {
      await db.$connect();
      // Prisma's pg adapter can fail to start its first transaction on a cold pool
      // connection. A trivial query warms it before the scheduler or requests use one.
      // Bounded retries also absorb brief DNS/DNeon cold-start failures.
      await withDbRetry(() => db.$queryRaw`select 1`);
      await withDbRetry(() => importSharkTankStartups(db));
      await withDbRetry(() => backfillSharkTankIdeaCategories(db));
      if (config.DEMO_MODE) await seedDemo(db, config.API_PUBLIC_URL);
      await repositories.cache.prune();
      await jobs.start();
      schedules.start();
    },
    async close() {
      streams.close();
      await schedules.stop();
      await jobs.stop();
      await events.flush();
      await db.$disconnect();
    },
  };
}
export type Runtime = ReturnType<typeof createRuntime>;
