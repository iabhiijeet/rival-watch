import type { PrismaClient } from '../generated/prisma/client.js';
import { type CheckSchedule, checkScheduleSchema, type ScheduleInterval } from '../shared/index.js';
import { toDto } from './serialize.js';

export function nextRunAt(now: Date, intervalMinutes: number): Date {
  return new Date(now.getTime() + intervalMinutes * 60_000);
}

export type ClaimedSchedule = {
  id: string;
  pageId: string;
  intervalMinutes: number;
  nextRunAt: Date;
};

export class ScheduleRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(companyId?: string, limit = 50, offset = 0) {
    const rows = await this.db.checkSchedule.findMany({
      where: companyId ? { page: { competitor: { companyId } } } : {},
      take: limit,
      skip: offset,
      orderBy: { nextRunAt: 'asc' },
    });
    return rows.map((row) => toDto(checkScheduleSchema, row));
  }

  async get(id: string) {
    const row = await this.db.checkSchedule.findUnique({ where: { id } });
    return row ? toDto(checkScheduleSchema, row) : null;
  }

  async findByPage(pageId: string) {
    const row = await this.db.checkSchedule.findUnique({ where: { pageId } });
    return row ? toDto(checkScheduleSchema, row) : null;
  }

  async upsert(pageId: string, intervalMinutes: ScheduleInterval, enabled = true) {
    const now = new Date();
    return toDto(
      checkScheduleSchema,
      await this.db.checkSchedule.upsert({
        where: { pageId },
        create: {
          pageId,
          intervalMinutes,
          enabled,
          nextRunAt: nextRunAt(now, intervalMinutes),
        },
        update: {
          intervalMinutes,
          enabled,
          ...(enabled ? { nextRunAt: nextRunAt(now, intervalMinutes) } : {}),
        },
      }),
    );
  }

  /** Atomically advance one due schedule so two workers cannot enqueue the same run. */
  async claimDue(now: Date): Promise<ClaimedSchedule | null> {
    return this.db.$transaction(async (tx) => {
      const due = await tx.checkSchedule.findFirst({
        where: { enabled: true, nextRunAt: { lte: now } },
        orderBy: { nextRunAt: 'asc' },
        select: { id: true, pageId: true, intervalMinutes: true },
      });
      if (!due) return null;
      const advanced = nextRunAt(now, due.intervalMinutes);
      const claimed = await tx.checkSchedule.updateMany({
        where: { id: due.id, enabled: true, nextRunAt: { lte: now } },
        data: { nextRunAt: advanced, lastRunAt: now },
      });
      return claimed.count === 1 ? { ...due, nextRunAt: advanced } : null;
    });
  }

  async setEnabled(id: string, enabled: boolean) {
    return toDto(
      checkScheduleSchema,
      await this.db.checkSchedule.update({ where: { id }, data: { enabled } }),
    );
  }

  async delete(id: string) {
    await this.db.checkSchedule.delete({ where: { id } });
  }
}

export function isCheckSchedule(value: CheckSchedule | null): value is CheckSchedule {
  return value !== null;
}
