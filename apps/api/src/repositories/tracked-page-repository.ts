import { type PageKind, trackedPageSchema } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { toDto } from './serialize.js';

export class TrackedPageRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(competitorId?: string, limit = 50, offset = 0) {
    return (
      await this.db.trackedPage.findMany({
        where: competitorId ? { competitorId } : {},
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'asc' },
      })
    ).map((row) => toDto(trackedPageSchema, row));
  }

  async get(id: string) {
    const row = await this.db.trackedPage.findUnique({ where: { id } });
    return row ? toDto(trackedPageSchema, row) : null;
  }

  async findByUrl(url: string) {
    const row = await this.db.trackedPage.findFirst({ where: { url } });
    return row ? toDto(trackedPageSchema, row) : null;
  }

  async findByMonitor(monitorId: string) {
    const row = await this.db.trackedPage.findUnique({ where: { monitorId } });
    return row ? toDto(trackedPageSchema, row) : null;
  }

  async signingSecret(id: string) {
    return (
      (await this.db.trackedPage.findUnique({ where: { id }, select: { webhookSecret: true } }))
        ?.webhookSecret ?? null
    );
  }

  async upsert(input: {
    competitorId: string;
    url: string;
    kind: PageKind;
    enabled: boolean;
    id?: string;
  }) {
    return toDto(
      trackedPageSchema,
      await this.db.trackedPage.upsert({
        where: { competitorId_url: { competitorId: input.competitorId, url: input.url } },
        create: input,
        update: { kind: input.kind },
      }),
    );
  }

  async setMonitor(id: string, monitorId: string, webhookSecret: string | null) {
    return toDto(
      trackedPageSchema,
      await this.db.trackedPage.update({ where: { id }, data: { monitorId, webhookSecret } }),
    );
  }

  async update(id: string, enabled: boolean) {
    return toDto(
      trackedPageSchema,
      await this.db.trackedPage.update({ where: { id }, data: { enabled } }),
    );
  }

  async clearMonitor(id: string) {
    await this.db.trackedPage.update({
      where: { id },
      data: { monitorId: null, webhookSecret: null },
    });
  }

  async delete(id: string) {
    await this.db.trackedPage.delete({ where: { id } });
  }
}
