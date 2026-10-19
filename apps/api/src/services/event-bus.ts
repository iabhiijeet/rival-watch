import { randomUUID } from 'node:crypto';

import { type AgentEvent, agentEventSchema } from '@rivalwatch/shared';

import type { EventRepository, PublishedEvent } from '../repositories/event-repository.js';

export type TraceContext = { runId: string; node: string; competitorId?: string };

export class AgentEventBus {
  private readonly listeners = new Set<(event: PublishedEvent) => void>();
  private pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly repository: Pick<EventRepository, 'append'>) {}

  publish(
    context: TraceContext,
    type: AgentEvent['type'],
    message: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    const event = agentEventSchema.parse({
      id: randomUUID(),
      runId: context.runId,
      node: context.node,
      ...(context.competitorId ? { competitorId: context.competitorId } : {}),
      type,
      message,
      ...(metadata ? { metadata } : {}),
      occurredAt: new Date().toISOString(),
    });
    const write = async () => {
      const stored = await this.repository.append(event);
      for (const listener of this.listeners) {
        try {
          listener(stored);
        } catch {
          this.listeners.delete(listener);
        }
      }
    };
    const operation = this.pending.then(write, write);
    this.pending = operation.catch(() => undefined);
    return operation;
  }

  subscribe(listener: (event: PublishedEvent) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async flush() {
    await this.pending;
  }
}

export async function traceNode<T>(
  bus: AgentEventBus,
  context: TraceContext,
  work: () => Promise<T>,
): Promise<T> {
  await bus.publish(context, 'node.started', `${context.node} started`);
  try {
    const result = await work();
    await bus.publish(context, 'result', `${context.node} completed`);
    return result;
  } catch (error) {
    await bus.publish(context, 'error', `${context.node} failed`);
    throw error;
  }
}
