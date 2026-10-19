'use client';
import type { Change } from '@rivalwatch/shared';
import { useState } from 'react';

import { ChangeCard } from '@/components/changes/change-card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import { useChanges, useCompetitors, useSnapshots } from '@/hooks/use-intelligence';
import { errorMessage } from '@/lib/utils';
function TimelineEntry({ change, name }: { change: Change; name: string }) {
  const snapshots = useSnapshots(change.pageId);
  return (
    <div>
      <ChangeCard
        change={change}
        competitorName={name}
        snapshot={snapshots.data?.find((snapshot) => snapshot.id === change.currentSnapshotId)}
      />
      {snapshots.isPending && (
        <p role="status" className="p-2 text-xs text-muted-foreground">
          Loading capture…
        </p>
      )}
      {snapshots.error && (
        <ErrorState
          message="Could not load the captured screenshot."
          retry={() => {
            void snapshots.refetch();
          }}
        />
      )}
    </div>
  );
}
export function ChangeTimeline() {
  const changes = useChanges();
  const competitors = useCompetitors();
  const [severity, setSeverity] = useState('all');
  const [competitorId, setCompetitorId] = useState('all');
  const visible = changes.data?.filter(
    (change) =>
      (severity === 'all' || change.classification === severity) &&
      (competitorId === 'all' || change.competitorId === competitorId),
  );
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-primary uppercase">
          Signals over noise
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Change timeline</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          What changed, why it matters, and your next move.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="text-xs">
          Severity
          <select
            className="ml-2 rounded-lg border bg-background p-2"
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
          >
            {['all', 'significant', 'minor', 'noise'].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Competitor
          <select
            className="ml-2 max-w-56 rounded-lg border bg-background p-2"
            value={competitorId}
            onChange={(event) => setCompetitorId(event.target.value)}
          >
            <option value="all">All competitors</option>
            {competitors.data?.map((competitor) => (
              <option key={competitor.id} value={competitor.id}>
                {competitor.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {changes.isPending || competitors.isPending ? (
        <LoadingState label="Loading changes…" />
      ) : changes.error || competitors.error ? (
        <ErrorState
          message={errorMessage(changes.error ?? competitors.error)}
          retry={() => {
            void changes.refetch();
            void competitors.refetch();
          }}
        />
      ) : !visible?.length ? (
        <EmptyState
          title="No changes in this view"
          detail="Adjust your filters, check a tracked page, or simulate a demo change."
        />
      ) : (
        visible.map((change) => (
          <TimelineEntry
            key={change.id}
            change={change}
            name={
              competitors.data?.find((competitor) => competitor.id === change.competitorId)?.name ??
              'Competitor'
            }
          />
        ))
      )}
    </div>
  );
}
