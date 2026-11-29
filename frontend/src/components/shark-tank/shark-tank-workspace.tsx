'use client';
import type { SharkTankQuery, SharkTankStartup } from '@rivalwatch/shared';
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
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import {
  useDiscoverSharkTankCompetitors,
  useResearchSharkTankScenario,
  useSharkTankStartup,
  useSharkTankStartups,
  useSharkTankSummary,
} from '@/hooks/use-shark-tank';
import { cn, errorMessage, formatTime } from '@/lib/utils';

const sourceUrl = 'https://github.com/satya-thirumani/shark-tank-india';
const pageSizes = [25, 50, 100];

function formatAmount(value: number | null) {
  if (value === null) return '—';
  if (value >= 100) {
    const crores = value / 100;
    return `₹${Number.isInteger(crores) ? crores : crores.toFixed(1)} Cr`;
  }
  return `₹${value} L`;
}

function formatPercent(value: number | null) {
  return value === null ? '—' : `${value}%`;
}

function formatFlag(value: boolean | null) {
  return value === null ? '—' : value ? 'Yes' : 'No';
}

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function IdeaTags({ categories, limit = 2 }: { categories: string[]; limit?: number }) {
  const visible = categories.slice(0, limit);
  const remaining = categories.length - visible.length;
  return (
    <span className="flex flex-wrap gap-1">
      {visible.map((category) => (
        <span
          key={category}
          className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
        >
          {category}
        </span>
      ))}
      {remaining > 0 && <span className="text-[11px] text-muted-foreground">+{remaining}</span>}
    </span>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-lg border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value ?? 'Not publicly reported'}</p>
    </div>
  );
}

function fundingFields(startup: SharkTankStartup) {
  return [
    { label: 'Ask', value: formatAmount(startup.originalAskLakhs) },
    { label: 'Ask equity', value: formatPercent(startup.askEquity) },
    { label: 'Requested valuation', value: formatAmount(startup.requestedValuation) },
    { label: 'Offer accepted', value: formatFlag(startup.acceptedOffer) },
    { label: 'Deal amount', value: formatAmount(startup.dealAmountLakhs) },
    { label: 'Deal equity', value: formatPercent(startup.dealEquity) },
    { label: 'Deal debt', value: formatAmount(startup.dealDebtLakhs) },
    { label: 'Debt interest', value: formatPercent(startup.debtInterest) },
    { label: 'Deal valuation', value: formatAmount(startup.dealValuation) },
    { label: 'Royalty', value: formatFlag(startup.royaltyDeal) },
    { label: 'Advisory equity', value: formatPercent(startup.advisoryEquity) },
    { label: 'Conditions', value: formatFlag(startup.dealConditions) },
  ];
}

export function SharkTankWorkspace() {
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [season, setSeason] = useState('');
  const [industry, setIndustry] = useState('');
  const [ideaCategory, setIdeaCategory] = useState('');
  const [fundedOnly, setFundedOnly] = useState(false);
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
  const detail = useSharkTankStartup(selectedId);
  const discover = useDiscoverSharkTankCompetitors();
  const scenario = useResearchSharkTankScenario();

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
                  <tr
                    key={startup.id}
                    onClick={() => setSelectedId(startup.id)}
                    className={cn(
                      'cursor-pointer transition-colors hover:bg-muted/50',
                      selectedId === startup.id && 'bg-primary/5',
                    )}
                  >
                    <td className="px-5 py-3">
                      <p className="font-medium">{startup.startupName}</p>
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

      {selectedId && (
        <Card>
          <CardHeader className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">
                {detail.data
                  ? `Season ${detail.data.season} · Pitch ${detail.data.pitchNumber ?? '—'} · Aired ${formatDate(detail.data.originalAirDate)}`
                  : 'Startup detail'}
              </p>
              <CardTitle className="mt-1 text-2xl">
                {detail.data?.startupName ?? 'Loading startup…'}
              </CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>
              Close
            </Button>
          </CardHeader>
          <CardContent>
            {detail.isPending ? (
              <LoadingState label="Loading startup details…" />
            ) : detail.isError ? (
              <ErrorState
                message={errorMessage(detail.error)}
                retry={() => {
                  void detail.refetch();
                }}
              />
            ) : detail.data ? (
              <>
                <p className="max-w-3xl text-sm text-muted-foreground">
                  {detail.data.businessDescription ?? 'No business description was recorded.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                  {detail.data.industry && <span>Industry: {detail.data.industry}</span>}
                  <span className="flex items-center gap-1">
                    Ideas: <IdeaTags categories={detail.data.ideaCategories} limit={4} />
                  </span>
                  {detail.data.startedIn && <span>Founded: {detail.data.startedIn}</span>}
                  {detail.data.foundersCity && <span>City: {detail.data.foundersCity}</span>}
                  {detail.data.foundersState && <span>State: {detail.data.foundersState}</span>}
                  {detail.data.yearlyRevenueLakhs !== null && (
                    <span>Revenue: {formatAmount(detail.data.yearlyRevenueLakhs)}</span>
                  )}
                </div>

                <div className="mt-6 rounded-lg border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">Current scenario</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Sourced from live web research and cached for seven days. Missing valuation
                        means none was publicly reported.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={scenario.isPending}
                      onClick={() =>
                        scenario.mutate({
                          id: detail.data?.id ?? '',
                          force: Boolean(detail.data?.currentScenario),
                        })
                      }
                    >
                      <RefreshCw
                        aria-hidden="true"
                        className={scenario.isPending ? 'animate-spin' : ''}
                      />
                      {scenario.isPending
                        ? 'Researching…'
                        : detail.data.currentScenario
                          ? 'Refresh research'
                          : 'Research current status'}
                    </Button>
                  </div>
                  {scenario.isError && (
                    <ErrorState
                      message={errorMessage(scenario.error)}
                      retry={() =>
                        scenario.mutate({
                          id: detail.data?.id ?? '',
                          force: Boolean(detail.data?.currentScenario),
                        })
                      }
                    />
                  )}
                  {detail.data.currentScenario ? (
                    <>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <Fact
                          label="Operating status"
                          value={detail.data.currentScenario.operatingStatus}
                        />
                        <Fact
                          label="Reported valuation"
                          value={detail.data.currentScenario.currentValuation}
                        />
                        <Fact
                          label="Valuation as of"
                          value={detail.data.currentScenario.valuationAsOf}
                        />
                        <Fact
                          label="Latest funding"
                          value={detail.data.currentScenario.latestFunding}
                        />
                        <Fact
                          label="Revenue / scale"
                          value={detail.data.currentScenario.revenueOrScale}
                        />
                      </div>
                      <p className="mt-4 text-sm text-muted-foreground">
                        {detail.data.currentScenario.summary}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {detail.data.currentScenario.sources.map((source) => (
                          <a
                            key={source.url}
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs text-primary hover:bg-muted"
                          >
                            {source.title}
                            <ExternalLink aria-hidden="true" className="size-3" />
                          </a>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="mt-4">
                      <EmptyState
                        title="No current research yet"
                        detail="Run live research to get a sourced status, reported valuation, and evidence links."
                      />
                    </div>
                  )}
                  {detail.data.currentScenarioGeneratedAt && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Researched {formatTime(detail.data.currentScenarioGeneratedAt)}
                    </p>
                  )}
                </div>

                <h3 className="mt-6 text-sm font-semibold">On-show funding terms</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {fundingFields(detail.data).map((field) => (
                    <div key={field.label} className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">{field.label}</p>
                      <p className="mt-1 font-medium tabular-nums">{field.value}</p>
                    </div>
                  ))}
                </div>

                <h3 className="mt-6 text-sm font-semibold">Shark breakdown</h3>
                {detail.data.sharks.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No shark-by-shark split was recorded for this pitch.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {detail.data.sharks.map((shark) => (
                      <span key={shark.name} className="rounded-lg border px-3 py-2 text-xs">
                        <strong className="font-medium">{shark.name}</strong>
                        <span className="ml-2 text-muted-foreground">
                          {formatAmount(shark.amountLakhs)}
                          {shark.equity !== null && ` · ${formatPercent(shark.equity)}`}
                          {shark.debtLakhs !== null && ` · debt ${formatAmount(shark.debtLakhs)}`}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-8 border-t pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">Competitors</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Live sourced alternatives from search, LLM ranking, or Context.dev research.
                        Results are cached for seven days.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={discover.isPending}
                      onClick={() => discover.mutate(detail.data?.id ?? '')}
                    >
                      <Sparkles
                        aria-hidden="true"
                        className={discover.isPending ? 'animate-spin' : ''}
                      />
                      {discover.isPending ? 'Researching…' : 'Find competitors'}
                    </Button>
                  </div>
                  {discover.isError && (
                    <ErrorState
                      message={errorMessage(discover.error)}
                      retry={() => discover.mutate(detail.data?.id ?? '')}
                    />
                  )}
                  {detail.data.discoveredCompetitors.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="No competitors researched yet"
                        detail="Run live discovery to find three to five sourced alternatives."
                      />
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {detail.data.discoveredCompetitors.map((competitor) => (
                        <li key={competitor.websiteUrl} className="rounded-lg border p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <a
                              href={competitor.websiteUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 font-medium text-primary hover:underline"
                            >
                              {competitor.name}
                              <ExternalLink aria-hidden="true" className="size-3" />
                            </a>
                            {competitor.sourceUrl && (
                              <a
                                href={competitor.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-muted-foreground underline"
                              >
                                Evidence
                              </a>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {competitor.description}
                          </p>
                          <p className="mt-2 text-xs">{competitor.reason}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  {detail.data.competitorsGeneratedAt && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Generated {formatTime(detail.data.competitorsGeneratedAt)}
                    </p>
                  )}
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
