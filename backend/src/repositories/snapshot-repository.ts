import { createHash } from 'node:crypto';

import { type JsonValue, snapshotSchema } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { databaseJson, toDto } from './serialize.js';

export type SnapshotInput = {
  pageId: string;
  competitorId: string;
  sourceUrl: string;
  content: string;
  extractedJson: JsonValue;
  screenshotUrl: string | null;
  agentRunId?: string;
  createdAt?: Date;
  id?: string;
};

export class SnapshotRepository {
  constructor(private readonly db: PrismaClient) {}

  async get(id: string) {
    const row = await this.db.snapshot.findUnique({ where: { id } });
    return row ? toDto(snapshotSchema, row) : null;
  }

  async latest(pageId: string, excludeRunId?: string) {
    const rows = await this.db.snapshot.findMany({
      where: {
        pageId,
        ...(excludeRunId
          ? { OR: [{ agentRunId: null }, { agentRunId: { not: excludeRunId } }] }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 1,
    });
    return rows[0] ? toDto(snapshotSchema, rows[0]) : null;
  }

  async forRun(agentRunId: string) {
    const row = await this.db.snapshot.findUnique({ where: { agentRunId } });
    return row ? toDto(snapshotSchema, row) : null;
  }

  async list(pageId: string, limit = 50, offset = 0) {
    return (
      await this.db.snapshot.findMany({
        where: { pageId },
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
      })
    ).map((row) => toDto(snapshotSchema, row));
  }

  async create(input: SnapshotInput) {
    const data = {
      ...input,
      contentHash: createHash('sha256').update(input.content).digest('hex'),
      extractedJson: databaseJson(input.extractedJson),
    };
    const row = input.agentRunId
      ? await this.db.snapshot.upsert({
          where: { agentRunId: input.agentRunId },
          create: data,
          update: {},
        })
      : await this.db.snapshot.create({ data });
    return toDto(snapshotSchema, row);
  }
}
