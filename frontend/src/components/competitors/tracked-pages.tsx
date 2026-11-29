'use client';
import type { ScheduleInterval, TrackedPage } from '@rivalwatch/shared';
import { RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import {
  useCheckNow,
  useCompetitors,
  usePages,
  useRun,
  useSnapshots,
} from '@/hooks/use-intelligence';
import { useDeleteSchedule, useSchedules, useUpsertSchedule } from '@/hooks/use-schedules';
import { errorMessage, formatTime } from '@/lib/utils';
function PageRow({ page, name }: { page: TrackedPage; name: string }) {
  const snapshots = useSnapshots(page.id);
  const check = useCheckNow();
  const run = useRun(check.data?.id);
  const schedules = useSchedules();
  const upsert = useUpsertSchedule();
  const remove = useDeleteSchedule();
  const schedule = schedules.data?.find((item) => item.pageId === page.id);
  const busy = check.isPending || ['queued', 'running'].includes(run.data?.status ?? '');
  const changeCadence = (value: string) => {
    if (value === '0') {
      if (schedule) remove.mutate(schedule.id);
      return;
    }
    upsert.mutate({
      pageId: page.id,
      intervalMinutes: Number(value) as ScheduleInterval,
      enabled: true,
    });
  };
  return (
    <li className="border-t py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {name}
            <span className="ml-2 rounded bg-muted px-2 py-0.5 text-[10px] font-normal text-muted-foreground">
              {page.kind}
            </span>
            {!page.enabled && <span className="ml-2 text-xs text-muted-foreground">Paused</span>}
          </p>
          <a
            href={page.url}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block max-w-[65vw] truncate text-xs text-muted-foreground hover:text-primary sm:max-w-md"
          >
            {page.url}
          </a>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {snapshots.isPending
              ? 'Loading last checked…'
              : snapshots.isError
                ? 'Last checked unavailable'
                : snapshots.data[0]
                  ? `Last checked ${formatTime(snapshots.data[0].createdAt)}`
                  : 'Not checked yet'}
          </p>
        </div>
        <label className="text-xs text-muted-foreground">
          Auto-check
          <select
            aria-label={`Automatic check cadence for ${name} ${page.kind}`}
            className="ml-2 rounded-lg border bg-background px-2 py-1.5 text-foreground disabled:opacity-50"
            value={schedule?.intervalMinutes ?? 0}
            disabled={!page.enabled || upsert.isPending || remove.isPending}
            onChange={(event) => changeCadence(event.target.value)}
          >
            <option value={0}>Off</option>
            <option value={60}>Hourly</option>
            <option value={360}>Every 6 hours</option>
            <option value={720}>Every 12 hours</option>
            <option value={1440}>Daily</option>
          </select>
        </label>
        <Button
          variant="outline"
          size="sm"
          disabled={busy || !page.enabled}
          aria-label={`Check ${name} ${page.kind} now`}
          onClick={() => check.mutate(page.id)}
        >
          <RefreshCw className={busy ? 'animate-spin' : ''} />
          {busy ? 'Checking…' : 'Check now'}
        </Button>
      </div>
      {check.error && <ErrorState message={errorMessage(check.error)} />}
      {(upsert.error || remove.error) && (
        <ErrorState message={errorMessage(upsert.error ?? remove.error)} />
      )}
      {run.error && <ErrorState message={errorMessage(run.error)} />}
      {run.data?.status === 'failed' && (
        <ErrorState message={run.data.error ?? 'The check failed. Please try again.'} />
      )}
      {run.data?.status === 'completed' && (
        <p role="status" className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
          Check completed.
        </p>
      )}
    </li>
  );
}
export function TrackedPages() {
  const pages = usePages();
  const competitors = useCompetitors();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tracked pages</CardTitle>
        <p className="text-xs text-muted-foreground">Pricing, releases, and hiring signals.</p>
      </CardHeader>
      <CardContent>
        {pages.isPending || competitors.isPending ? (
          <LoadingState />
        ) : pages.isError || competitors.isError ? (
          <ErrorState
            message={errorMessage(pages.error ?? competitors.error)}
            retry={() => {
              void pages.refetch();
              void competitors.refetch();
            }}
          />
        ) : !pages.data.length ? (
          <EmptyState
            title="No tracked pages"
            detail="Complete onboarding to start watching competitor pages."
          />
        ) : (
          <ul>
            {pages.data.map((page) => (
              <PageRow
                key={page.id}
                page={page}
                name={
                  competitors.data.find((item) => item.id === page.competitorId)?.name ??
                  'Competitor'
                }
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
