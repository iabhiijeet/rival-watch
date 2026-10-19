import type { JsonValue } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { databaseJson } from './serialize.js';

export class ScrapeCacheRepository {
  constructor(private readonly db: PrismaClient) {}

  async get(key: string) {
    const row = await this.db.scrapeCache.findUnique({ where: { key } });
    return row && row.expiresAt.getTime() > Date.now() ? row.result : null;
  }

  async put(key: string, result: JsonValue, ttlMs: number) {
    const data = { result: databaseJson(result), expiresAt: new Date(Date.now() + ttlMs) };
    await this.db.scrapeCache.upsert({ where: { key }, create: { key, ...data }, update: data });
  }

  async prune() {
    await this.db.scrapeCache.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  }
}
