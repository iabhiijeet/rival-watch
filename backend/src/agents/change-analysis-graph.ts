import { Annotation, END, START, StateGraph } from '@langchain/langgraph';

import { logger } from '../config/logger.js';
import type { ContextService } from '../integrations/context-dev/context-service.js';
import type { AnswerResult, SearchResult } from '../integrations/context-dev/types.js';
import type { SlackNotifier } from '../integrations/slack-notifier.js';
import type { LlmService } from '../llm/llm-service.js';
import type { Repositories } from '../repositories/index.js';
import { toJson } from '../repositories/serialize.js';
import type { AlertService } from '../services/alert-service.js';
import type { ClassificationService } from '../services/classification-service.js';
import { diffContent } from '../services/diff-service.js';
import { type AgentEventBus, traceNode } from '../services/event-bus.js';
import {
  type Change,
  type ClassifierResult,
  type DiffResult,
  type Snapshot,
  type StrategistResult,
  strategistResultSchema,
  type TrackedPage,
} from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

const ChangeState = Annotation.Root({
  runId: Annotation<string>(),
  pageId: Annotation<string>(),
  page: Annotation<TrackedPage>(),
  previous: Annotation<Snapshot | null>(),
  current: Annotation<Snapshot>(),
  diffResult: Annotation<DiffResult>(),
  classification: Annotation<ClassifierResult>(),
  strategy: Annotation<StrategistResult | null>(),
  researchResult: Annotation<{ search: SearchResult[]; answer: AnswerResult } | null>(),
  change: Annotation<Change | null>(),
  notification: Annotation<string>(),
});
type ChangeStateType = typeof ChangeState.State;

export type ChangeGraphDependencies = {
  repositories: Repositories;
  context: ContextService;
  classifier: ClassificationService;
  llm: LlmService;
  events: AgentEventBus;
  notifier: SlackNotifier;
  alerts: AlertService;
};

export function createChangeAnalysisGraph(deps: ChangeGraphDependencies) {
  const { repositories: repo, events, context } = deps;
  const trace = (state: ChangeStateType, node: string) => ({
    runId: state.runId,
    node,
    ...(state.page ? { competitorId: state.page.competitorId } : {}),
  });
  const node =
    (name: string, work: (state: ChangeStateType) => Promise<Partial<ChangeStateType>>) =>
    (state: ChangeStateType) =>
      traceNode(events, trace(state, name), () => work(state));

  const alertOnChange = async (state: ChangeStateType, change: Change | null) => {
    if (!change) return;
    try {
      const count = await deps.alerts.evaluate(change, state.page);
      if (count > 0)
        await events.publish(
          trace(state, 'notify'),
          'result',
          `${count} in-app alert${count === 1 ? '' : 's'} created`,
          { count },
        );
    } catch {
      // Alerts are an output of the analysis, never a reason to lose the saved change.
      logger.warn({ runId: state.runId }, 'Analysis saved; in-app alert evaluation failed');
      await events.publish(
        trace(state, 'notify'),
        'error',
        'Analysis saved, but in-app alerts failed',
      );
    }
  };

  const record = async (state: ChangeStateType) => {
    if (!state.previous || !state.diffResult.hasChanges) return null;
    const competitor = await repo.competitors.get(state.page.competitorId);
    const change = await repo.changes.upsert({
      agentRunId: state.runId,
      competitorId: state.page.competitorId,
      pageId: state.pageId,
      previousSnapshotId: state.previous.id,
      currentSnapshotId: state.current.id,
      summary: `${competitor?.name ?? 'Competitor'}: ${state.page.kind} page changed`,
      diff: state.diffResult.patch,
      ...state.classification,
      impact: state.strategy?.whatThisMeans ?? null,
      recommendation: state.strategy?.recommendation ?? null,
    });
    if (state.strategy)
      await repo.battlecards.upsert(
        state.page.competitorId,
        toJson({
          ...state.strategy,
          changeId: change.id,
          sourceUrl: state.page.url,
          sources: state.researchResult?.answer.sources ?? [],
          classification: state.classification,
        }),
      );
    return change;
  };

  return new StateGraph(ChangeState)
    .addNode(
      'fetchSnapshot',
      node('fetchSnapshot', async (state) => {
        const page = await repo.pages.get(state.pageId);
        if (!page) throw new AppError('Tracked page not found', 404, 'NOT_FOUND');
        if (!page.enabled) throw new AppError('Tracked page is disabled', 409, 'PAGE_DISABLED');
        const previous = await repo.snapshots.latest(page.id, state.runId);
        const existing = await repo.snapshots.forRun(state.runId);
        const scraped = existing
          ? null
          : await context.scrapePage(
              page.url,
              {
                forceFresh: true,
                screenshot: true,
                jsonSchema: {
                  type: 'object',
                  properties: { title: { type: 'string' }, summary: { type: 'string' } },
                },
              },
              { runId: state.runId, node: 'fetchSnapshot', competitorId: page.competitorId },
            );
        const current =
          existing ??
          (await repo.snapshots.create({
            pageId: page.id,
            competitorId: page.competitorId,
            agentRunId: state.runId,
            sourceUrl: page.url,
            content: scraped!.markdown,
            extractedJson: scraped!.extractedJson,
            screenshotUrl: scraped!.screenshotUrl,
          }));
        return { page, previous, current, strategy: null, researchResult: null, change: null };
      }),
    )
    .addNode(
      'diff',
      node('diff', async (state) => {
        const diff = state.previous
          ? diffContent(state.previous.content, state.current.content)
          : diffContent(state.current.content, state.current.content);
        await events.publish(
          trace(state, 'diff'),
          'result',
          state.previous ? 'Compared snapshots' : 'Recorded an initial baseline',
          { ...diff, patch: diff.patch.slice(0, 2_000) },
        );
        return { diffResult: diff };
      }),
    )
    .addNode(
      'classify',
      node('classify', async (state) => {
        const classification = await deps.classifier.classify(
          state.diffResult,
          state.page.kind,
          trace(state, 'classify'),
        );
        await events.publish(trace(state, 'classify'), 'result', classification.reasoning, {
          classification: classification.classification,
        });
        return { classification };
      }),
    )
    .addNode(
      'research',
      node('research', async (state) => {
        const competitor = await repo.competitors.get(state.page.competitorId);
        const question = `What context helps explain recent ${state.page.kind} changes by ${competitor?.name ?? state.page.url}? Distinguish evidence from inference.`;
        const search = await context.searchWeb(question, trace(state, 'research'));
        const answer = await context.answerQuestion(question, trace(state, 'research'));
        return { researchResult: { search, answer } };
      }),
    )
    .addNode(
      'strategize',
      node('strategize', async (state) => {
        const competitor = await repo.competitors.get(state.page.competitorId);
        const company = competitor ? await repo.companies.get(competitor.companyId) : null;
        const strategy = await deps.llm.structured(
          strategistResultSchema,
          'Explain what this competitor change means for our company and suggest a concrete response. Ground claims in the diff and sourced research; clearly frame implications as hypotheses.',
          {
            company,
            competitor,
            page: state.page.url,
            diff: state.diffResult,
            research: state.researchResult,
          },
          {
            whatThisMeans: `Demo interpretation: the ${state.page.kind} update may change how buyers compare our offer. Validate customer impact before changing positioning.`,
            recommendation:
              'Review the captured evidence with product and sales, update the competitor battlecard, and prepare a factual customer-facing comparison.',
          },
          trace(state, 'strategize'),
        );
        await events.publish(trace(state, 'strategize'), 'result', strategy.whatThisMeans, {
          recommendation: strategy.recommendation,
        });
        return { strategy };
      }),
    )
    .addNode(
      'notify',
      node('notify', async (state) => {
        const change = await record(state);
        if (!change) return { change, notification: 'skipped' };
        await alertOnChange(state, change);
        try {
          await events.publish(
            trace(state, 'notify'),
            'tool.called',
            'Posting optional Slack notification',
          );
          const notification = await deps.notifier.notify(change, state.current);
          return { change, notification };
        } catch {
          logger.warn({ runId: state.runId }, 'Analysis saved; Slack notification failed');
          await events.publish(
            trace(state, 'notify'),
            'error',
            'Analysis saved, but Slack notification failed',
          );
          return { change, notification: 'failed' };
        }
      }),
    )
    .addNode(
      'record',
      node('record', async (state) => {
        const change = await record(state);
        await alertOnChange(state, change);
        return { change, notification: 'skipped' };
      }),
    )
    .addEdge(START, 'fetchSnapshot')
    .addEdge('fetchSnapshot', 'diff')
    .addEdge('diff', 'classify')
    .addConditionalEdges(
      'classify',
      (state) => (state.classification.classification === 'significant' ? 'research' : 'record'),
      { research: 'research', record: 'record' },
    )
    .addEdge('research', 'strategize')
    .addEdge('strategize', 'notify')
    .addEdge('notify', END)
    .addEdge('record', END)
    .compile();
}
