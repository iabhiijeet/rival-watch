import { type Change, changeSchema, type Classification } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { toDto } from './serialize.js';

export class ChangeRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(
    input: {
      competitorId?: string;
      classification?: Classification;
      since?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) {
    const rows = await this.db.change.findMany({
      where: {
        ...(input.competitorId ? { competitorId: input.competitorId } : {}),
        ...(input.classification ? { classification: input.classification } : {}),
        ...(input.since ? { detectedAt: { gte: new Date(input.since) } } : {}),
      },
      take: input.limit ?? 50,
      skip: input.offset ?? 0,
      orderBy: { detectedAt: 'desc' },
    });
    return rows.map((row) => toDto(changeSchema, row));
  }

  async upsert(input: Omit<Change, 'id' | 'detectedAt'> & { detectedAt?: string }) {
    const data = {
      ...input,
      ...(input.detectedAt ? { detectedAt: new Date(input.detectedAt) } : {}),
    };
    return toDto(
      changeSchema,
      await this.db.change.upsert({
        where: { agentRunId: input.agentRunId },
        create: data,
        update: {},
      }),
    );
  }
}
