'use client';
import { Download, TrendingUp } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import { useInsights } from '@/hooks/use-insights';
import { useChanges } from '@/hooks/use-intelligence';
import { changesCsv, downloadText } from '@/lib/export';
import { errorMessage } from '@/lib/utils';

const periods = [7, 30, 90];

export function InsightsPanel() {
  const [days, setDays] = useState(30);
  const insights = useInsights(days);
  const changes = useChanges();
  const max = Math.max(1, ...(insights.data?.buckets.map((bucket) => bucket.total) ?? [1]));

  const exportCsv = () => {
    const rows = changes.data ?? [];
    downloadText(
      `rivalwatch-changes-${new Date().toISOString().slice(0, 10)}.csv`,
      changesCsv(rows),
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-widest text-primary uppercase">
            Signal, not noise
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Insights</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Change volume, severity mix, and the competitors moving fastest.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs">
            Period
            <select
              className="ml-2 rounded-lg border bg-background p-2"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              {periods.map((value) => (
                <option key={value} value={value}>
                  Last {value} days
                </option>
              ))}
            </select>
          </label>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!changes.data?.length}>
            <Download />
            Export CSV
          </Button>
        </div>
      </div>
      {insights.isPending ? (
        <LoadingState label="Calculating insights…" />
      ) : insights.isError ? (
        <ErrorState
          message={errorMessage(insights.error)}
          retry={() => {
            void insights.refetch();
          }}
        />
      ) : !insights.data ? (
        <EmptyState title="No insights available" detail="Select a company to see its signals." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: 'Changes detected', value: insights.data.totalChanges },
              { label: 'Significant', value: insights.data.significantChanges },
              { label: 'Active competitors', value: insights.data.activeCompetitors },
            ].map((item) => (
              <Card key={item.label} className="p-5">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-2 text-2xl font-semibold">{item.value}</p>
              </Card>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp aria-hidden="true" className="size-4" />
                  Daily change volume
                </CardTitle>
              </CardHeader>
              <CardContent>
                {insights.data.totalChanges === 0 ? (
                  <EmptyState
                    title="No changes in this period"
                    detail="Run a check or simulate a change to populate the chart."
                  />
                ) : (
                  <ol className="space-y-2" aria-label="Changes per day">
                    {insights.data.buckets.map((bucket) => (
                      <li key={bucket.date} className="flex items-center gap-3 text-xs">
                        <span className="w-24 shrink-0 text-muted-foreground">{bucket.date}</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full rounded-full bg-primary"
                            style={{ width: `${(bucket.total / max) * 100}%` }}
                          />
                        </span>
                        <span className="w-16 text-right tabular-nums">
                          {bucket.total}
                          {bucket.significant > 0 && (
                            <span className="ml-1 text-primary">({bucket.significant})</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Severity mix</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 text-sm">
                    {Object.entries(insights.data.byClassification).map(([label, value]) => (
                      <li key={label} className="flex items-center justify-between gap-4">
                        <span className="capitalize">{label}</span>
                        <span className="tabular-nums">{value}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Most active competitors</CardTitle>
                </CardHeader>
                <CardContent>
                  {insights.data.topCompetitors.length === 0 ? (
                    <EmptyState
                      title="No activity yet"
                      detail="Competitors appear here after their first detected change."
                    />
                  ) : (
                    <ol className="space-y-3 text-sm">
                      {insights.data.topCompetitors.map((competitor) => (
                        <li
                          key={competitor.competitorId}
                          className="flex items-center justify-between gap-4"
                        >
                          <span className="truncate">{competitor.name}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {competitor.changes} changes · {competitor.significant} significant
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
