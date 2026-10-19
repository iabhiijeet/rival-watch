import { battlecardSchema, type JsonValue } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { databaseJson, toDto } from './serialize.js';

export class BattlecardRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(competitorId?: string, limit = 50, offset = 0) {
    return (
      await this.db.battlecard.findMany({
        where: competitorId ? { competitorId } : {},
        take: limit,
        skip: offset,
        orderBy: { generatedAt: 'desc' },
      })
    ).map((row) => toDto(battlecardSchema, row));
  }

  async upsert(competitorId: string, content: JsonValue) {
    const data = { content: databaseJson(content), generatedAt: new Date() };
    return toDto(
      battlecardSchema,
      await this.db.battlecard.upsert({
        where: { competitorId },
        create: { competitorId, ...data },
        update: data,
      }),
    );
  }
}
