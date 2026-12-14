'use client';
import { type AgentEvent, agentEventSchema } from '@rivalwatch/shared';
import { useEffect, useState } from 'react';

import { apiBaseUrl } from '@/lib/api-client';

export type EventConnection = 'connecting' | 'connected' | 'reconnecting' | 'closed';
export function useAgentEvents(runId?: string) {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [connection, setConnection] = useState<EventConnection>('connecting');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let disposed = false;
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const seen = new Set<string>();
    let lastEventId: string | undefined;
    const connect = () => {
      const query = new URLSearchParams({
        ...(runId ? { runId } : {}),
        ...(lastEventId ? { after: lastEventId } : {}),
      });
      source = new EventSource(`${apiBaseUrl}/events?${query}`, { withCredentials: true });
      source.onopen = () => {
        if (!disposed) {
          setConnection('connected');
          setError(null);
        }
      };
      source.addEventListener('agent-event', (message: MessageEvent<string>) => {
        if (disposed) return;
        try {
          const event = agentEventSchema.parse(JSON.parse(message.data));
          lastEventId = event.id;
          if (seen.has(event.id)) return;
          seen.add(event.id);
          // Bound both the rendered trace and the deduplication window.
          if (seen.size > 2_000) {
            const first = seen.values().next().value;
            if (first) seen.delete(first);
          }
          setEvents((current) => [...current, event].slice(-300));
        } catch {
          setError('An invalid event was received and skipped.');
        }
      });
      source.onerror = () => {
        if (disposed) return;
        setConnection('reconnecting');
        setError('Connection interrupted. Reconnecting automatically…');
        // Native EventSource retries preserve Last-Event-ID. Recreate only a terminal connection.
        if (source.readyState === EventSource.CLOSED) retry = setTimeout(connect, 3_000);
      };
    };
    connect();
    return () => {
      disposed = true;
      source.close();
      clearTimeout(retry);
    };
  }, [runId]);
  return {
    events: runId ? events.filter((event) => event.runId === runId) : events,
    connection,
    error,
  };
}
