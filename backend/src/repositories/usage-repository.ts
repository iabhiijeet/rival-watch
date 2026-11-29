import type { PrismaClient } from '../generated/prisma/client.js';
import { type UsageEntry, usageEntrySchema } from '../shared/index.js';
import { toDto } from './serialize.js';

export class UsageRepository {
  constructor(private readonly db: PrismaClient) {}

  async append(data: Omit<UsageEntry, 'id' | 'createdAt'>) {
    await this.db.usageLog.create({ data });
  }

  async summary() {
    // These reads are independent; a transaction would only add a cold-connection
    // failure mode without making the snapshot meaningfully more consistent.
    const [totals, unknownCreditCalls, entries] = await Promise.all([
      this.db.usageLog.aggregate({ _count: { id: true }, _sum: { creditsUsed: true } }),
      this.db.usageLog.count({ where: { creditsUsed: null } }),
      this.db.usageLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);
    return {
      calls: totals._count.id,
      creditsUsed: totals._sum.creditsUsed ?? 0,
      unknownCreditCalls,
      entries: entries.map((row) => toDto(usageEntrySchema, row)),
    };
  }
}
