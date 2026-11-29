import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import { agentRunSchema, type JsonValue } from '../shared/index.js';
import { databaseJson, toDto } from './serialize.js';

export class AgentRunRepository {
  constructor(private readonly db: PrismaClient) {}

  async get(id: string) {
    const row = await this.db.agentRun.findUnique({ where: { id } });
    return row ? toDto(agentRunSchema, row) : null;
  }

  async create(input: {
    id?: string;
    kind: string;
    input: JsonValue;
    pageId?: string;
    companyId?: string;
    externalEventId?: string;
    status?: string;
  }) {
    try {
      return {
        run: toDto(
          agentRunSchema,
          await this.db.agentRun.create({ data: { ...input, input: databaseJson(input.input) } }),
        ),
        duplicate: false,
      };
    } catch (error) {
      if (
        input.externalEventId &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const row = await this.db.agentRun.findUnique({
          where: { externalEventId: input.externalEventId },
        });
        if (row) return { run: toDto(agentRunSchema, row), duplicate: true };
      }
      throw error;
    }
  }

  async claimNext() {
    const row = await this.db.agentRun.findFirst({
      where: { status: 'queued' },
      orderBy: { createdAt: 'asc' },
    });
    if (!row) return null;
    const claimed = await this.db.agentRun.updateMany({
      where: { id: row.id, status: 'queued' },
      data: { status: 'running', startedAt: new Date() },
    });
    return claimed.count === 1 ? { id: row.id, kind: row.kind, input: row.input } : null;
  }

  async complete(id: string, result: JsonValue) {
    return toDto(
      agentRunSchema,
      await this.db.agentRun.update({
        where: { id },
        data: { status: 'completed', result: databaseJson(result), completedAt: new Date() },
      }),
    );
  }

  async fail(id: string) {
    await this.db.agentRun.update({
      where: { id },
      data: {
        status: 'failed',
        error: 'Agent run failed; inspect the correlated trace and server logs',
        completedAt: new Date(),
      },
    });
  }

  async recoverInterrupted() {
    // Recover runs left in-flight by a previous worker process.
    await this.db.agentRun.updateMany({
      where: { status: 'running', kind: { not: 'chat' } },
      data: { status: 'queued', startedAt: null },
    });
    await this.db.agentRun.updateMany({
      where: { status: 'running', kind: 'chat' },
      data: {
        status: 'failed',
        error: 'Chat interrupted by server restart',
        completedAt: new Date(),
      },
    });
  }
}
