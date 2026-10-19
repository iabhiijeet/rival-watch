'use client';
import { ArrowRight, Check, Globe, Radar } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { AgentFeed } from '@/components/agent-feed/agent-feed';
import { useWorkspace } from '@/components/layout/workspace-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/view-state';
import { useOnboarding } from '@/hooks/use-onboarding';
import { errorMessage } from '@/lib/utils';
export function Onboarding() {
  const [url, setUrl] = useState('');
  const flow = useOnboarding();
  const { selectCompany } = useWorkspace();
  const discovering =
    flow.discovery.isPending || ['queued', 'running'].includes(flow.run.data?.status ?? '');
  const tracking =
    flow.tracking.isPending || ['queued', 'running'].includes(flow.trackingRun.data?.status ?? '');
  const complete = flow.trackingRun.data?.status === 'completed';
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-primary uppercase">Set your radar</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Know who you’re up against.</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          Enter your website. Your agent will learn what you do, find competitors, and let you
          choose who to follow.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4 text-primary" />
            1. Your company
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              flow.discovery.mutate(url);
            }}
          >
            <label htmlFor="company-url" className="text-sm font-medium">
              Company website URL
            </label>
            <div className="flex flex-wrap gap-3">
              <Input
                id="company-url"
                type="url"
                autoComplete="url"
                placeholder="https://yourcompany.com"
                className="flex-1"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                disabled={discovering || tracking}
                required
              />
              <Button type="submit" disabled={discovering || tracking}>
                <Radar />
                {discovering ? 'Discovering…' : 'Discover competitors'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Mock mode accepts any company URL and uses fictional competitors at zero cost.
            </p>
          </form>
          {flow.discovery.error && <ErrorState message={errorMessage(flow.discovery.error)} />}
          {flow.run.error && <ErrorState message={errorMessage(flow.run.error)} />}
          {flow.run.data?.status === 'failed' && (
            <ErrorState message={flow.run.data.error ?? 'Discovery failed. Try again.'} />
          )}
          {discovering && <LoadingState label="Researching your market…" />}
        </CardContent>
      </Card>
      {flow.suggestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>2. Confirm your watchlist</CardTitle>
            <p className="text-xs text-muted-foreground">
              Remove any suggestions you don’t want to track. Nothing is monitored until you
              confirm.
            </p>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {flow.suggestions.map((item) => (
                <li key={item.websiteUrl} className="flex items-start gap-3 rounded-lg border p-4">
                  <input
                    type="checkbox"
                    id={item.websiteUrl}
                    checked={!flow.removed.includes(item.websiteUrl)}
                    onChange={() => flow.toggle(item.websiteUrl)}
                    disabled={tracking || complete}
                    className="mt-1 size-4 accent-indigo-600"
                  />
                  <label htmlFor={item.websiteUrl} className="flex-1">
                    <span className="block text-sm font-semibold">{item.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {item.description}
                    </span>
                    <span className="mt-1 block text-xs text-primary">{item.websiteUrl}</span>
                  </label>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={tracking || complete}
                    onClick={() => flow.toggle(item.websiteUrl)}
                  >
                    {flow.removed.includes(item.websiteUrl) ? 'Restore' : 'Remove'}
                  </Button>
                </li>
              ))}
            </ul>
            <Button
              className="mt-5"
              disabled={tracking || complete || !flow.selected.length}
              onClick={() => flow.tracking.mutate(flow.selected.map((item) => item.websiteUrl))}
            >
              {complete ? <Check /> : <ArrowRight />}
              {tracking
                ? 'Starting tracking…'
                : complete
                  ? 'Tracking started'
                  : `Start tracking ${flow.selected.length} competitors`}
            </Button>
            {flow.tracking.error && <ErrorState message={errorMessage(flow.tracking.error)} />}
            {flow.trackingRun.error && (
              <ErrorState message={errorMessage(flow.trackingRun.error)} />
            )}
            {flow.trackingRun.data?.status === 'failed' && (
              <ErrorState
                message={flow.trackingRun.data.error ?? 'Tracking setup failed. Try again.'}
              />
            )}
            {complete && (
              <div role="status" className="mt-4 rounded-lg bg-emerald-500/10 p-4 text-sm">
                Your watchlist is ready.{' '}
                <Link
                  href="/"
                  className="font-semibold text-primary underline"
                  onClick={() => {
                    if (flow.companyId) selectCompany(flow.companyId);
                  }}
                >
                  Open your dashboard
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      {flow.invalidResult && (
        <ErrorState message="Discovery returned an invalid result. Please try again." />
      )}
      <AgentFeed compact runId={flow.tracking.data?.id ?? flow.discovery.data?.id} />
    </div>
  );
}
