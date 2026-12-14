'use client';
import type { AgentEvent } from '@rivalwatch/shared';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import { AuthProvider } from '@/components/layout/auth-provider';
import { WorkspaceProvider } from '@/components/layout/workspace-provider';
import { type EventConnection, useAgentEvents } from '@/hooks/use-agent-events';
import { dataKey } from '@/hooks/use-intelligence';

const TraceContext = createContext<{
  events: AgentEvent[];
  connection: EventConnection;
  error: string | null;
}>({ events: [], connection: 'connecting', error: null });
export const useTrace = () => useContext(TraceContext);
function TraceProvider({ children }: { children: ReactNode }) {
  const trace = useAgentEvents();
  const client = useQueryClient();
  const lastEvent = trace.events.at(-1);
  useEffect(() => {
    if (!lastEvent) return;
    const timer = setTimeout(() => {
      void client.invalidateQueries({ queryKey: dataKey });
    }, 250);
    return () => clearTimeout(timer);
  }, [lastEvent, client]);
  return <TraceContext.Provider value={trace}>{children}</TraceContext.Provider>;
}
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5_000,
            refetchInterval: 15_000,
            retry: 1,
            refetchOnWindowFocus: true,
          },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

/** Workspace data and agent events are only available to signed-in users. */
export function ProtectedProviders({ children }: { children: ReactNode }) {
  return (
    <WorkspaceProvider>
      <TraceProvider>{children}</TraceProvider>
    </WorkspaceProvider>
  );
}
