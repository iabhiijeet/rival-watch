'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FlaskConical } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/view-state';
import { dataKey, usePages, useRun } from '@/hooks/use-intelligence';
import { apiClient } from '@/lib/api-client';
import { errorMessage } from '@/lib/utils';
export function DemoControls() {
  const [visible, setVisible] = useState(false);
  const client = useQueryClient();
  const pages = usePages();
  const simulate = useMutation({
    mutationFn: apiClient.simulate,
    onSuccess: () => client.invalidateQueries({ queryKey: dataKey }),
  });
  const seed = useMutation({
    mutationFn: apiClient.seed,
    onSuccess: () => client.invalidateQueries({ queryKey: dataKey }),
  });
  const run = useRun(simulate.data?.id);
  const busy =
    simulate.isPending || seed.isPending || ['queued', 'running'].includes(run.data?.status ?? '');
  return (
    <div className="mt-10 border-t pt-5">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={visible}
        aria-controls="demo-panel"
        onClick={() => setVisible(!visible)}
      >
        <FlaskConical />
        Demo controls
      </Button>
      {visible && (
        <section
          id="demo-panel"
          aria-label="Demo controls"
          className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-5"
        >
          <h2 className="font-semibold">See the agent in action</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Mock API mode only. Fixture data uses zero credits. Seeding preserves existing history.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              disabled={
                busy || !pages.data?.some((page) => page.kind === 'pricing' && page.enabled)
              }
              onClick={() =>
                simulate.mutate(
                  pages.data?.find((page) => page.kind === 'pricing' && page.enabled)?.id,
                )
              }
            >
              {busy ? 'Working…' : 'Simulate competitor price cut'}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => seed.mutate()}>
              Seed demo history
            </Button>
          </div>
          {simulate.error && <ErrorState message={errorMessage(simulate.error)} />}
          {seed.error && <ErrorState message={errorMessage(seed.error)} />}
          {run.error && <ErrorState message={errorMessage(run.error)} />}
          {run.data?.status === 'failed' && (
            <ErrorState message={run.data.error ?? 'Simulation failed. Please try again.'} />
          )}
          {run.data?.status === 'completed' && (
            <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
              Analysis complete. The timeline and battlecard have been refreshed.
            </p>
          )}
          {seed.isSuccess && (
            <p role="status" className="mt-3 text-sm">
              Demo history is ready.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
