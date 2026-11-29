import { logger } from '../config/logger.js';
import type { Repositories } from '../repositories/index.js';
import type { ScheduleInterval } from '../shared/index.js';
import { AppError } from '../utils/app-error.js';
import type { JobService } from './job-service.js';

const TICK_MS = 30_000;
const MAX_DUE_PER_TICK = 25;

export class ScheduleService {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  private active: Promise<void> | null = null;

  constructor(
    private readonly repositories: Repositories,
    private readonly jobs: JobService,
  ) {}

  list(companyId?: string, limit = 50, offset = 0) {
    return this.repositories.schedules.list(companyId, limit, offset);
  }

  async upsert(pageId: string, intervalMinutes: ScheduleInterval, enabled = true) {
    if (!(await this.repositories.pages.get(pageId)))
      throw new AppError('Tracked page not found', 404, 'NOT_FOUND');
    return this.repositories.schedules.upsert(pageId, intervalMinutes, enabled);
  }

  async remove(id: string) {
    if (!(await this.repositories.schedules.get(id)))
      throw new AppError('Schedule not found', 404, 'NOT_FOUND');
    await this.repositories.schedules.delete(id);
  }

  /** Claim due pages and enqueue bounded work; failures stay visible in agent runs. */
  async runDue(now: Date = new Date()): Promise<number> {
    let enqueued = 0;
    while (enqueued < MAX_DUE_PER_TICK) {
      const due = await this.repositories.schedules.claimDue(now);
      if (!due) break;
      const page = await this.repositories.pages.get(due.pageId);
      if (!page || !page.enabled) {
        if (page) await this.repositories.schedules.setEnabled(due.id, false);
        continue;
      }
      await this.jobs.enqueue({ kind: 'analysis', pageId: due.pageId });
      enqueued += 1;
    }
    return enqueued;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => this.kick(), TICK_MS);
    this.timer.unref();
  }

  async stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    await this.active;
  }

  private kick() {
    if (!this.running || this.active) return;
    this.active = (async () => {
      try {
        await this.runDue();
      } catch (error: unknown) {
        logger.error({ err: error }, 'Scheduled check tick failed');
      } finally {
        this.active = null;
      }
    })();
  }
}
