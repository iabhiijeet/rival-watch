// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAgentEvents } from '@/hooks/use-agent-events';

class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn(() => {
    this.readyState = 2;
  });
  constructor(readonly url: string) {
    super();
    FakeEventSource.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  fail(terminal = false) {
    this.readyState = terminal ? 2 : 0;
    this.onerror?.();
  }
  emit(value: unknown) {
    this.dispatchEvent(new MessageEvent('agent-event', { data: JSON.stringify(value) }));
  }
}
const event = {
  id: '1c8e9e1a-96ef-4320-8fc5-4db821121001',
  runId: '1c8e9e1a-96ef-4320-8fc5-4db821121002',
  node: 'classify',
  type: 'result',
  message: 'Significant pricing change',
  occurredAt: '2026-10-19T12:00:00.000Z',
};
describe('useAgentEvents', () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it('validates, deduplicates, and filters events by run', () => {
    const { result } = renderHook(() => useAgentEvents(event.runId));
    const source = FakeEventSource.instances[0]!;
    expect(source.url).toContain(`runId=${event.runId}`);
    act(() => {
      source.open();
      source.emit(event);
      source.emit(event);
      source.emit({ bad: true });
    });
    expect(result.current.connection).toBe('connected');
    expect(result.current.events).toEqual([event]);
    expect(result.current.error).toContain('invalid event');
  });
  it('lets EventSource resume native retries and cleans up on unmount', () => {
    const { result, unmount } = renderHook(() => useAgentEvents());
    const source = FakeEventSource.instances[0]!;
    act(() => {
      source.open();
      source.emit(event);
      source.fail();
    });
    expect(result.current.connection).toBe('reconnecting');
    expect(FakeEventSource.instances).toHaveLength(1);
    act(() => source.open());
    expect(result.current.error).toBeNull();
    expect(result.current.events).toHaveLength(1);
    unmount();
    expect(source.close).toHaveBeenCalledOnce();
  });
  it('recreates terminal connections and cancels scheduled retries on cleanup', () => {
    vi.useFakeTimers();
    const { unmount } = renderHook(() => useAgentEvents());
    act(() => FakeEventSource.instances[0]!.fail(true));
    act(() => vi.advanceTimersByTime(3_000));
    expect(FakeEventSource.instances).toHaveLength(2);
    act(() => FakeEventSource.instances[1]!.fail(true));
    unmount();
    act(() => vi.advanceTimersByTime(3_000));
    expect(FakeEventSource.instances).toHaveLength(2);
  });
});
