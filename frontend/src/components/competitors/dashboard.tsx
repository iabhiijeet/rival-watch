'use client';
import { ArrowRight, Coins, Radar, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { AgentFeed } from '@/components/agent-feed/agent-feed';
import { ChatPanel } from '@/components/chat/chat-panel';
import { CompetitorCard } from '@/components/competitors/competitor-card';
import { TrackedPages } from '@/components/competitors/tracked-pages';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import { useChanges, useCompetitors, usePages, useUsage } from '@/hooks/use-intelligence';
import { errorMessage } from '@/lib/utils';
export function Dashboard() {
  const competitors = useCompetitors();
  const pages = usePages();
  const changes = useChanges();
  const usage = useUsage();
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-widest text-primary uppercase">
            Market intelligence
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Your competitive edge.</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Stay close to the moves that matter. Let your agent handle the watching.
          </p>
        </div>
        <Button asChild>
          <Link href="/onboarding">
            Add competitors
            <ArrowRight />
          </Link>
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Competitors watched',
            value: competitors.data?.length,
            icon: Radar,
            error: competitors.error,
          },
          {
            label: 'Significant changes',
            value: changes.data?.filter((change) => change.classification === 'significant').length,
            icon: Sparkles,
            error: changes.error,
          },
          {
            label: 'Credits used',
            value: usage.data?.creditsUsed,
            icon: Coins,
            error: usage.error,
          },
        ].map(({ label, value, icon: Icon, error }) => (
          <Card key={label} className="flex items-center gap-4 p-5">
            <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold">
                {error ? 'Unavailable' : (value ?? '…')}
              </p>
            </div>
          </Card>
        ))}
      </div>
      {usage.error && (
        <ErrorState
          message={errorMessage(usage.error)}
          retry={() => {
            void usage.refetch();
          }}
        />
      )}
      {usage.data && usage.data.unknownCreditCalls > 0 && (
        <p className="text-xs text-muted-foreground">
          Credit totals exclude {usage.data.unknownCreditCalls} calls with unreported usage.
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section aria-label="Competitors">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold">Your watchlist</h2>
              <span className="text-xs text-muted-foreground">Always watching. Always ready.</span>
            </div>
            {competitors.isPending ? (
              <LoadingState label="Loading your watchlist…" />
            ) : competitors.isError ? (
              <ErrorState
                message={errorMessage(competitors.error)}
                retry={() => {
                  void competitors.refetch();
                }}
              />
            ) : !competitors.data.length ? (
              <EmptyState
                title="Build your watchlist"
                detail="Enter your company URL to discover competitors and confirm who to track."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {competitors.data.map((competitor) => (
                  <CompetitorCard
                    key={competitor.id}
                    competitor={competitor}
                    pageCount={
                      pages.data?.filter((page) => page.competitorId === competitor.id).length ?? 0
                    }
                  />
                ))}
              </div>
            )}
          </section>
          <TrackedPages />
        </div>
        <div className="space-y-6">
          <AgentFeed compact />
          <ChatPanel />
        </div>
      </div>
    </div>
  );
}
