import { type AgentEvent, agentEventSchema } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { databaseJson, toJson } from './serialize.js';

export type PublishedEvent = { sequence: number; event: AgentEvent };

export class EventRepository {
  constructor(private readonly db: PrismaClient) {}

  async append(event: AgentEvent): Promise<PublishedEvent> {
    const row = await this.db.agentEventRecord.create({
      data: { id: event.id, runId: event.runId, payload: databaseJson(toJson(event)) },
    });
    return { sequence: row.sequence, event };
  }

  async sequenceForId(id: string) {
    return (
      (await this.db.agentEventRecord.findUnique({ where: { id }, select: { sequence: true } }))
        ?.sequence ?? null
    );
  }

  async after(sequence: number, runId?: string): Promise<PublishedEvent[]> {
    return (
      await this.db.agentEventRecord.findMany({
        where: { sequence: { gt: sequence }, ...(runId ? { runId } : {}) },
        orderBy: { sequence: 'asc' },
        take: 200,
      })
    ).map((row) => ({ sequence: row.sequence, event: agentEventSchema.parse(row.payload) }));
  }
}
