'use client';
import { Activity, Check, CircleAlert, RotateCw, Terminal, Wrench } from 'lucide-react';

import { useTrace } from '@/components/layout/providers';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/view-state';
import { cn, formatTime } from '@/lib/utils';
const icons = {
  'node.started': Activity,
  'tool.called': Wrench,
  result: Check,
  error: CircleAlert,
  retry: RotateCw,
  'run.started': Terminal,
  'run.completed': Check,
  'run.failed': CircleAlert,
};
export function AgentFeed({
  compact = false,
  runId,
}: {
  compact?: boolean;
  runId?: string | undefined;
}) {
  const { events, connection, error } = useTrace();
  const visible = events
    .filter((event) => !runId || event.runId === runId)
    .slice(compact ? -8 : -150)
    .reverse();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Live agent feed</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Every step, with the evidence behind it.
          </p>
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase',
            connection === 'connected'
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : 'bg-amber-500/10 text-amber-700',
          )}
        >
          {connection === 'connected' ? 'Live' : connection}
        </span>
      </CardHeader>
      <CardContent>
        {error && (
          <p role="status" className="mb-3 text-xs text-amber-700">
            {error}
          </p>
        )}
        {!visible.length && (
          <EmptyState
            title="Listening for signals"
            detail="Start onboarding, check a page, or simulate a change to see the agent work."
          />
        )}
        <ol
          aria-label="Agent events"
          aria-live="polite"
          aria-relevant="additions"
          className={cn('space-y-3 overflow-y-auto', compact ? 'max-h-[480px]' : 'max-h-[900px]')}
        >
          {visible.map((event) => {
            const Icon = icons[event.type];
            return (
              <li key={event.id} className="flex gap-3 rounded-lg border bg-background p-3">
                <span
                  className={cn(
                    'mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary',
                    ['error', 'run.failed'].includes(event.type) &&
                      'bg-destructive/10 text-destructive',
                  )}
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {event.node} · {event.type}
                    </span>
                    <time dateTime={event.occurredAt} className="text-[10px] text-muted-foreground">
                      {formatTime(event.occurredAt)}
                    </time>
                  </div>
                  <p className="mt-1 break-words text-xs leading-5">{event.message}</p>
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-muted-foreground">Details</summary>
                    <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2">
                      {JSON.stringify({ runId: event.runId, ...event.metadata }, null, 2)}
                    </pre>
                  </details>
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
