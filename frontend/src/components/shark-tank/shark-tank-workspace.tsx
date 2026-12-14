'use client';
import type { SharkTankQuery } from '@rivalwatch/shared';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { useAuth } from '@/components/layout/auth-provider';
import { formatAmount, formatPercent, IdeaTags } from '@/components/shark-tank/shark-tank-detail';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import {
  useRunSharkTankCompetitorBatch,
  useRunSharkTankEnrichmentBatch,
  useSharkTankCompetitorStatus,
  useSharkTankEnrichmentStatus,
  useSharkTankStartups,
  useSharkTankSummary,
} from '@/hooks/use-shark-tank';
import { cn, errorMessage } from '@/lib/utils';

const sourceUrl = 'https://github.com/satya-thirumani/shark-tank-india';
const pageSizes = [25, 50, 100];

export function SharkTankWorkspace() {
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [season, setSeason] = useState('');
  const [industry, setIndustry] = useState('');
  const [ideaCategory, setIdeaCategory] = useState('');
  const [fundedOnly, setFundedOnly] = useState(false);
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);
  const { status } = useAuth();
  const canResearch = status === 'authenticated';

  const summary = useSharkTankSummary();
  const input: SharkTankQuery = {
    limit,
    offset,
    fundedOnly,
    ...(season ? { season: Number(season) } : {}),
    ...(industry ? { industry } : {}),
    ...(ideaCategory ? { ideaCategory } : {}),
    ...(search ? { search } : {}),
  };
  const list = useSharkTankStartups(input);
  const enrichmentStatus = useSharkTankEnrichmentStatus(canResearch);
  const batch = useRunSharkTankEnrichmentBatch();
  const competitorStatus = useSharkTankCompetitorStatus(canResearch);
  const competitorBatch = useRunSharkTankCompetitorBatch();

  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  const resetPage = () => setOffset(0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-widest text-primary uppercase">
            Public deal intelligence
          </p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-semibold tracking-tight">
            <Trophy aria-hidden="true" className="size-7 text-primary" />
            Shark Tank India
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Browse every pitch by industry and idea, then inspect on-show terms and sourced current
            valuation research for each startup.
          </p>
        </div>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Dataset source
          <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Startups', value: summary.data?.total ?? '—' },
          { label: 'Deals accepted', value: summary.data?.funded ?? '—' },
          { label: 'Industries', value: summary.data?.industries.length ?? '—' },
          { label: 'Idea tags', value: summary.data?.ideaCategories.length ?? '—' },
        ].map((item) => (
          <Card key={item.label} className="p-5">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-2 truncate text-2xl font-semibold">{item.value}</p>
          </Card>
        ))}
      </div>

      {canResearch ? (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium">
                <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
                Company profile coverage
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {enrichmentStatus.data
                  ? `${enrichmentStatus.data.enriched} of ${enrichmentStatus.data.total} profiles stored · ${enrichmentStatus.data.pending} pending`
                  : 'Loading profile coverage…'}
              </p>
              {batch.isError && (
                <p className="mt-1 text-xs text-destructive">{errorMessage(batch.error)}</p>
              )}
            </div>
            <Button
              size="sm"
              disabled={batch.isPending || (enrichmentStatus.data?.pending ?? 0) === 0}
              onClick={() => batch.mutate({ limit: 10 })}
            >
              <RefreshCw aria-hidden="true" className={batch.isPending ? 'animate-spin' : ''} />
              {batch.isPending ? 'Enriching…' : 'Enrich next 10'}
            </Button>
          </Card>

          <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium">
                <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
                Competitor coverage
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {competitorStatus.data
                  ? `${competitorStatus.data.withCompetitors} of ${competitorStatus.data.total} startups have 2–3 sourced competitors · ${competitorStatus.data.pending} pending`
                  : 'Loading competitor coverage…'}
              </p>
              {competitorBatch.isError && (
                <p className="mt-1 text-xs text-destructive">
                  {errorMessage(competitorBatch.error)}
                </p>
              )}
            </div>
            <Button
              size="sm"
              disabled={competitorBatch.isPending || (competitorStatus.data?.pending ?? 0) === 0}
              onClick={() => competitorBatch.mutate({ limit: 10 })}
            >
              <RefreshCw
                aria-hidden="true"
                className={competitorBatch.isPending ? 'animate-spin' : ''}
              />
              {competitorBatch.isPending ? 'Researching…' : 'Discover next 10'}
            </Button>
          </Card>
        </>
      ) : (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="flex items-center gap-2 text-xs font-medium">
              <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
              Unlock live company research
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in to run sourced profiles, current scenarios, and competitor discovery.
            </p>
          </div>
          <Button size="sm" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-4 p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium">
              <Tag aria-hidden="true" className="size-3.5 text-primary" />
              Browse by idea
              {ideaCategory && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-6 px-2"
                  onClick={() => {
                    setIdeaCategory('');
                    resetPage();
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {summary.data?.ideaCategories.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    setIdeaCategory(item.name === ideaCategory ? '' : item.name);
                    resetPage();
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs transition-colors hover:bg-muted',
                    ideaCategory === item.name && 'border-primary bg-primary/10 text-primary',
                  )}
                >
                  {item.name} <span className="text-muted-foreground">({item.count})</span>
                </button>
              ))}
            </div>
          </div>
          <div className="border-t pt-4">
            <p className="text-xs font-medium">Browse by industry</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {summary.data?.industries.slice(0, 8).map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    setIndustry(item.name === industry ? '' : item.name);
                    resetPage();
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs transition-colors hover:bg-muted',
                    industry === item.name && 'border-primary bg-primary/10 text-primary',
                  )}
                >
                  {item.name} <span className="text-muted-foreground">({item.count})</span>
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5">
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchDraft.trim());
              resetPage();
            }}
          >
            <label className="min-w-56 flex-1 text-xs">
              Search
              <Input
                className="mt-1"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="Startup, product, or city"
              />
            </label>
            <label className="text-xs">
              Season
              <select
                className="ml-2 rounded-lg border bg-background p-2"
                value={season}
                onChange={(event) => {
                  setSeason(event.target.value);
                  resetPage();
                }}
              >
                <option value="">All seasons</option>
                {summary.data?.seasons.map((item) => (
                  <option key={item.season} value={item.season}>
                    Season {item.season} ({item.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="max-w-56 text-xs">
              Industry
              <select
                className="ml-2 w-full rounded-lg border bg-background p-2"
                value={industry}
                onChange={(event) => {
                  setIndustry(event.target.value);
                  resetPage();
                }}
              >
                <option value="">All industries</option>
                {summary.data?.industries.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="max-w-56 text-xs">
              Idea
              <select
                className="ml-2 w-full rounded-lg border bg-background p-2"
                value={ideaCategory}
                onChange={(event) => {
                  setIdeaCategory(event.target.value);
                  resetPage();
                }}
              >
                <option value="">All ideas</option>
                {summary.data?.ideaCategories.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                className="size-4"
                checked={fundedOnly}
                onChange={(event) => {
                  setFundedOnly(event.target.checked);
                  resetPage();
                }}
              />
              Deals only
            </label>
            <Button type="submit" size="sm">
              <Search aria-hidden="true" />
              Search
            </Button>
          </form>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              {total} startup{total === 1 ? '' : 's'} · page {page} of {pages}
            </span>
            <div className="flex items-center gap-2">
              <label>
                Rows&nbsp;
                <select
                  className="rounded-lg border bg-background p-1.5"
                  value={limit}
                  onChange={(event) => {
                    setLimit(Number(event.target.value));
                    resetPage();
                  }}
                >
                  {pageSizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
              >
                <ChevronLeft aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + limit >= total}
                onClick={() => setOffset(offset + limit)}
              >
                Next
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {list.isPending ? (
        <LoadingState label="Loading Shark Tank startups…" />
      ) : list.isError ? (
        <ErrorState
          message={errorMessage(list.error)}
          retry={() => {
            void list.refetch();
          }}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No startups match these filters"
          detail="Clear the search or choose another season, industry, or idea."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Startup</th>
                  <th className="px-3 py-3 font-medium">Industry / ideas</th>
                  <th className="px-3 py-3 font-medium">Season</th>
                  <th className="px-3 py-3 font-medium">Ask</th>
                  <th className="px-3 py-3 font-medium">Deal</th>
                  <th className="px-3 py-3 font-medium">Sharks</th>
                  <th className="px-5 py-3 font-medium">Website</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((startup) => (
                  <tr key={startup.id} className="transition-colors hover:bg-muted/50">
                    <td className="px-5 py-3">
                      <Link
                        href={`/shark-tank/${startup.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {startup.startupName}
                      </Link>
                      <p className="max-w-64 truncate text-xs text-muted-foreground">
                        {startup.businessDescription ?? '—'}
                      </p>
                    </td>
                    <td className="max-w-64 px-3 py-3">
                      <p className="text-xs">{startup.industry ?? 'Unclassified'}</p>
                      <IdeaTags categories={startup.ideaCategories} />
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      S{startup.season} · #{startup.pitchNumber ?? '—'}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {formatAmount(startup.originalAskLakhs)}
                      <span className="block text-xs text-muted-foreground">
                        {formatPercent(startup.askEquity)} equity
                      </span>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {startup.acceptedOffer ? formatAmount(startup.dealAmountLakhs) : 'No deal'}
                      <span className="block text-xs text-muted-foreground">
                        {formatPercent(startup.dealEquity)} equity
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {startup.sharks.length
                        ? startup.sharks.map((shark) => shark.name).join(', ')
                        : '—'}
                    </td>
                    <td className="px-5 py-3">
                      {startup.companyWebsite ? (
                        <a
                          href={startup.companyWebsite}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          Visit
                          <ExternalLink aria-hidden="true" className="size-3" />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
