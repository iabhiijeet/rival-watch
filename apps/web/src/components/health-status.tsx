'use client';

import type { HealthResponse } from '@rivalwatch/shared';
import { useEffect, useState } from 'react';

import { apiClient } from '@/lib/api-client';

type HealthState =
  | { status: 'loading' }
  | { status: 'ready'; health: HealthResponse }
  | { status: 'error'; message: string };

export function HealthStatus() {
  const [state, setState] = useState<HealthState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    void apiClient.health(controller.signal).then(
      (health) => {
        if (!controller.signal.aborted) setState({ status: 'ready', health });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : 'Unable to check API health',
          });
        }
      },
    );
    return () => controller.abort();
  }, []);

  return (
    <section
      className="mt-8 rounded-xl border border-slate-200 bg-white p-6"
      aria-label="API health"
    >
      <h2 className="text-sm font-semibold text-slate-600">API connection</h2>
      <div role="status" aria-live="polite" className="mt-3">
        {state.status === 'loading' && <p className="text-slate-600">Checking API health…</p>}
        {state.status === 'ready' && (
          <>
            <p className="font-medium text-emerald-700">API is healthy</p>
            <p className="mt-1 text-sm text-slate-500">{state.health.service} · /health</p>
          </>
        )}
        {state.status === 'error' && (
          <>
            <p className="font-medium text-red-700">API unavailable</p>
            <p className="mt-1 text-sm text-slate-600">{state.message}</p>
          </>
        )}
      </div>
    </section>
  );
}
