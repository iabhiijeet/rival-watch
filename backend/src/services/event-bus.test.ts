import { describe, expect, it, vi } from 'vitest';

import { AgentEventBus, traceNode } from './event-bus.js';

describe('agent event bus', () => {
  it('persists before delivery and serializes concurrent publications', async () => {
    let sequence = 0;
    const stored: string[] = [];
    const bus = new AgentEventBus({
      append: async (event) => {
        stored.push(event.message);
        return { sequence: ++sequence, event };
      },
    });
    const received: string[] = [];
    const unsubscribe = bus.subscribe(({ event }) => {
      expect(stored).toContain(event.message);
      received.push(event.message);
    });
    const trace = { runId: '40000000-0000-4000-8000-000000000001', node: 'test' };
    await Promise.all([
      bus.publish(trace, 'node.started', 'first'),
      bus.publish(trace, 'result', 'second'),
    ]);
    expect(received).toEqual(['first', 'second']);
    unsubscribe();
    await bus.publish(trace, 'result', 'third');
    expect(received).toHaveLength(2);
  });

  it('emits a node error and preserves the original failure', async () => {
    let sequence = 0;
    const bus = new AgentEventBus({ append: async (event) => ({ sequence: ++sequence, event }) });
    const listener = vi.fn();
    bus.subscribe(listener);
    await expect(
      traceNode(
        bus,
        { runId: '40000000-0000-4000-8000-000000000001', node: 'classify' },
        async () => {
          throw new Error('failed');
        },
      ),
    ).rejects.toThrow('failed');
    expect(listener.mock.calls.map((call) => call[0].event.type)).toEqual([
      'node.started',
      'error',
    ]);
  });
});
