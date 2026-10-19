import { type JsonValue, type QueuedJob, queuedJobSchema } from '@rivalwatch/shared';

import { logger } from '../config/logger.js';
import type { Repositories } from '../repositories/index.js';
import { toJson } from '../repositories/serialize.js';
import type { AgentEventBus } from './event-bus.js';

export class JobService {
  private timer: ReturnType<typeof setInterval> | undefined;
  private active: Promise<void> | null = null;
  private running = false;
  private executor: ((runId: string, job: QueuedJob) => Promise<JsonValue>) | undefined;

  constructor(
    private readonly runs: Repositories['runs'],
    private readonly events: AgentEventBus,
  ) {}

  setExecutor(executor: (runId: string, job: QueuedJob) => Promise<JsonValue>) {
    this.executor = executor;
  }

  async enqueue(job: QueuedJob, externalEventId?: string) {
    const validated = queuedJobSchema.parse(job);
    const result = await this.runs.create({
      kind: validated.kind,
      input: toJson(validated),
      ...('pageId' in validated && validated.pageId ? { pageId: validated.pageId } : {}),
      ...(externalEventId ? { externalEventId } : {}),
    });
    this.kick();
    return result;
  }

  async start() {
    if (this.running) return;
    if (!this.executor) throw new Error('Job executor must be registered before starting');
    await this.runs.recoverInterrupted();
    this.running = true;
    this.timer = setInterval(() => this.kick(), 250);
    this.timer.unref();
    this.kick();
  }

  private kick() {
    if (!this.running || this.active) return;
    this.active = this.drain()
      .catch((error: unknown) => {
        logger.error({ err: error }, 'Job worker failed');
      })
      .finally(() => {
        this.active = null;
      });
  }

  private async drain() {
    const execute = this.executor;
    if (!execute) throw new Error('Job executor is not registered');
    while (this.running) {
      const run = await this.runs.claimNext();
      if (!run) return;
      const trace = { runId: run.id, node: 'run' };
      try {
        await this.events.publish(trace, 'run.started', `${run.kind} run started`);
        const result = await execute(run.id, queuedJobSchema.parse(run.input));
        await this.runs.complete(run.id, result);
        await this.events.publish(trace, 'run.completed', `${run.kind} run completed`);
      } catch (error) {
        logger.error({ err: error, runId: run.id }, 'Agent run failed');
        await this.runs.fail(run.id);
        await this.events.publish(trace, 'run.failed', `${run.kind} run failed`);
      }
    }
  }

  async stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    await this.active;
  }
}
