'use client';
import type { SharkTankEnrichmentRecord, SharkTankStartup } from '@rivalwatch/shared';
import { ArrowLeft, ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { useAuth } from '@/components/layout/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import {
  useDiscoverSharkTankCompetitors,
  useEnrichSharkTankStartup,
  useResearchSharkTankScenario,
  useSharkTankStartup,
} from '@/hooks/use-shark-tank';
import { errorMessage, formatTime } from '@/lib/utils';

export function formatAmount(value: number | null) {
  if (value === null) return '—';
  if (value >= 100) {
    const crores = value / 100;
    return `₹${Number.isInteger(crores) ? crores : crores.toFixed(1)} Cr`;
  }
  return `₹${value} L`;
}

export function formatPercent(value: number | null) {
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

export function IdeaTags({ categories, limit = 2 }: { categories: string[]; limit?: number }) {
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

function SourceLinks({ sources }: { sources: Array<{ title: string; url: string }> }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {sources.map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border bg-background px-3 py-1 text-xs text-primary hover:bg-muted"
        >
          {source.title}
          <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      ))}
    </div>
  );
}

function TagList({ values, empty }: { values: string[]; empty: string }) {
  if (values.length === 0) return <p className="mt-2 text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {values.map((value) => (
        <span
          key={value}
          className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground"
        >
          {value}
        </span>
      ))}
    </div>
  );
}

function EnrichmentPanel({
  enrichment,
  isResearching,
  researchError,
  onResearch,
}: {
  enrichment: SharkTankEnrichmentRecord | null;
  isResearching: boolean;
  researchError: string | null;
  onResearch: () => void;
}) {
  const profile = enrichment?.profile;
  return (
    <div className="mt-6 rounded-lg border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles aria-hidden="true" className="size-4 text-primary" />
            Full company profile
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Founders, funding rounds, investors, status, and scale from live public sources. Cached
            for seven days; unreported fields stay blank.
          </p>
        </div>
        <Button size="sm" disabled={isResearching} onClick={onResearch}>
          <RefreshCw aria-hidden="true" className={isResearching ? 'animate-spin' : ''} />
          {isResearching ? 'Researching…' : profile ? 'Refresh profile' : 'Research profile'}
        </Button>
      </div>
      {researchError && (
        <div className="mt-4">
          <ErrorState message={researchError} retry={onResearch} />
        </div>
      )}
      {!profile ? (
        <div className="mt-4">
          <EmptyState
            title="No company profile yet"
            detail="Run live research to store founders, later funding rounds, investors, and current scale."
          />
        </div>
      ) : (
        <>
          {enrichment?.lastError && (
            <p className="mt-3 text-xs text-destructive">Last error: {enrichment.lastError}</p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Fact
              label="Founded"
              value={profile.foundedYear === null ? null : String(profile.foundedYear)}
            />
            <Fact label="Headquarters city" value={profile.headquartersCity} />
            <Fact label="Headquarters state" value={profile.headquartersState} />
            <Fact label="Company type" value={profile.companyType} />
            <Fact label="Operating status" value={profile.currentStatus} />
            <Fact label="Reported valuation" value={profile.currentValuation} />
            <Fact label="Valuation as of" value={profile.valuationAsOf} />
            <Fact label="Latest funding" value={profile.latestFunding} />
            <Fact label="Revenue / scale" value={profile.revenueOrScale} />
            <Fact label="Employees" value={profile.employees} />
            <Fact label="Customers" value={profile.customers} />
          </div>
          {profile.businessModel && (
            <p className="mt-4 text-sm">
              <span className="text-muted-foreground">Business model: </span>
              {profile.businessModel}
            </p>
          )}
          {profile.pitchSummary && (
            <p className="mt-2 text-sm">
              <span className="text-muted-foreground">Pitch: </span>
              {profile.pitchSummary}
            </p>
          )}
          <div className="mt-5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Founders</h4>
            {profile.founders.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No founders were publicly reported.
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {profile.founders.map((founder) => (
                  <div key={founder.name} className="rounded-lg border bg-background p-3">
                    <p className="text-sm font-medium">{founder.name}</p>
                    {founder.role && (
                      <p className="mt-1 text-xs text-muted-foreground">{founder.role}</p>
                    )}
                    {founder.linkedInUrl && (
                      <a
                        href={founder.linkedInUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs text-primary"
                      >
                        LinkedIn
                        <ExternalLink aria-hidden="true" className="size-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Products</h4>
            <TagList values={profile.products} empty="No products were publicly reported." />
          </div>
          <div className="mt-5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Funding rounds</h4>
            {profile.fundingRounds.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No later funding rounds were publicly reported.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {profile.fundingRounds.map((round, index) => (
                  <div
                    key={`${round.stage ?? 'round'}-${round.date ?? index}`}
                    className="rounded-lg border bg-background p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{round.stage ?? 'Funding round'}</p>
                      <p className="text-xs text-muted-foreground">
                        {round.date ?? 'Date not reported'}
                      </p>
                    </div>
                    <p className="mt-1 text-sm">{round.amount ?? 'Amount not publicly reported'}</p>
                    {round.leadInvestor && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Lead: {round.leadInvestor}
                      </p>
                    )}
                    {round.investors.length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Investors: {round.investors.join(', ')}
                      </p>
                    )}
                    {round.description && (
                      <p className="mt-2 text-xs text-muted-foreground">{round.description}</p>
                    )}
                    {round.sourceUrl && (
                      <a
                        href={round.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs text-primary"
                      >
                        Round source
                        <ExternalLink aria-hidden="true" className="size-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Investors</h4>
            {profile.investors.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No investors were publicly reported.
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {profile.investors.map((investor) => (
                  <div key={investor.name} className="rounded-lg border bg-background p-3">
                    <p className="text-sm font-medium">{investor.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{investor.type}</p>
                    {investor.note && (
                      <p className="mt-1 text-xs text-muted-foreground">{investor.note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Milestones</h4>
            {profile.milestones.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No milestones were publicly reported.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {profile.milestones.map((milestone) => (
                  <li key={milestone}>{milestone}</li>
                ))}
              </ul>
            )}
          </div>
          {profile.notes && <p className="mt-4 text-sm text-muted-foreground">{profile.notes}</p>}
          <SourceLinks sources={profile.sources} />
          {enrichment && (
            <p className="mt-3 text-xs text-muted-foreground">
              Researched {formatTime(enrichment.generatedAt)} · {enrichment.attempts} failed
              attempts
            </p>
          )}
        </>
      )}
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

export function SharkTankDetail({ id }: { id: string }) {
  const { status } = useAuth();
  const canResearch = status === 'authenticated';
  const detail = useSharkTankStartup(id);
  const discover = useDiscoverSharkTankCompetitors();
  const scenario = useResearchSharkTankScenario();
  const enrich = useEnrichSharkTankStartup();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/shark-tank"
        className="inline-flex items-center gap-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        Back to Shark Tank India
      </Link>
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

              {canResearch ? (
                <EnrichmentPanel
                  enrichment={detail.data.enrichment}
                  isResearching={enrich.isPending}
                  researchError={enrich.isError ? errorMessage(enrich.error) : null}
                  onResearch={() =>
                    enrich.mutate({
                      id,
                      force: Boolean(detail.data?.enrichment),
                    })
                  }
                />
              ) : (
                <Card className="mt-6 border-primary/20 bg-primary/5 p-4">
                  <p className="text-sm font-medium">Sign in to see the sourced company profile</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Founders, later funding, investors, and current scale need an account.
                  </p>
                  <Button size="sm" className="mt-3" asChild>
                    <Link href="/login">Sign in</Link>
                  </Button>
                </Card>
              )}

              {canResearch && (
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
                          id,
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
                          id,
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
                      <SourceLinks sources={detail.data.currentScenario.sources} />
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
              )}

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

              {canResearch && (
                <div className="mt-8 border-t pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">
                        Competitors
                        {detail.data.discoveredCompetitors.length > 0 && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {detail.data.discoveredCompetitors.length} sourced
                          </span>
                        )}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Two to three sourced alternatives. Results are cached for seven days.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={discover.isPending}
                      onClick={() =>
                        discover.mutate({
                          id,
                          force: detail.data.discoveredCompetitors.length > 0,
                        })
                      }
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
                      retry={() =>
                        discover.mutate({
                          id,
                          force: detail.data.discoveredCompetitors.length > 0,
                        })
                      }
                    />
                  )}
                  {detail.data.discoveredCompetitors.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="No competitors researched yet"
                        detail="Run live discovery to find two to three sourced alternatives."
                      />
                    </div>
                  ) : (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
              )}
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
