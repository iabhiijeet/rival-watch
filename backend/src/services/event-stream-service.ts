import type { Response } from 'express';

import type { EventRepository, PublishedEvent } from '../repositories/event-repository.js';
import { AppError } from '../utils/app-error.js';
import type { AgentEventBus } from './event-bus.js';

export class EventStreamService {
  private readonly clients = new Set<Response>();

  constructor(
    private readonly events: AgentEventBus,
    private readonly repository: EventRepository,
  ) {}

  async stream(res: Response, runId?: string, lastEventId?: string) {
    if (this.clients.size >= 100)
      throw new AppError('Too many event stream connections', 503, 'STREAM_LIMIT');
    let sequence = lastEventId ? await this.repository.sequenceForId(lastEventId) : 0;
    if (sequence === null)
      throw new AppError(
        'Event cursor not found; reconnect without Last-Event-ID',
        400,
        'INVALID_CURSOR',
      );
    let cursor = sequence;
    let replaying = true;
    let closed = false;
    let pumping = false;
    const pending: PublishedEvent[] = [];
    const send = async (item: PublishedEvent) => {
      if (closed || item.sequence <= cursor || (runId && item.event.runId !== runId)) return;
      cursor = item.sequence;
      if (
        !res.write(
          `id: ${item.event.id}\nevent: agent-event\ndata: ${JSON.stringify(item.event)}\n\n`,
        )
      ) {
        await new Promise<void>((resolve) => {
          const finish = () => {
            clearTimeout(timeout);
            res.off('drain', finish);
            res.off('close', finish);
            resolve();
          };
          const timeout = setTimeout(() => {
            res.destroy();
            finish();
          }, 5_000);
          timeout.unref();
          res.once('drain', finish);
          res.once('close', finish);
        });
      }
    };
    const pump = async () => {
      if (pumping || replaying) return;
      pumping = true;
      try {
        while (!closed && pending.length) {
          pending.sort((a, b) => a.sequence - b.sequence);
          const item = pending.shift();
          if (item) await send(item);
        }
      } finally {
        pumping = false;
      }
    };
    // Subscribe before replaying to avoid a gap between the persisted log and live events.
    const unsubscribe = this.events.subscribe((item) => {
      if (runId && item.event.runId !== runId) return;
      if (pending.length >= 1_000) {
        res.destroy();
        return;
      }
      pending.push(item);
      void pump().catch(() => res.destroy());
    });
    this.clients.add(res);
    const heartbeat = setInterval(() => {
      if (!res.writableNeedDrain) res.write(': heartbeat\n\n');
    }, 15_000);
    heartbeat.unref();
    const close = () => {
      closed = true;
      clearInterval(heartbeat);
      unsubscribe();
      this.clients.delete(res);
    };
    res.once('close', close);
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 2000\n: connected\n\n');
    try {
      while (!closed) {
        const batch = await this.repository.after(sequence, runId);
        for (const item of batch) await send(item);
        const last = batch.at(-1);
        if (!last || batch.length < 200) break;
        sequence = last.sequence;
      }
      replaying = false;
      await pump();
    } catch (error) {
      close();
      res.destroy();
      throw error;
    }
  }

  close() {
    for (const client of this.clients) client.end();
  }
}
