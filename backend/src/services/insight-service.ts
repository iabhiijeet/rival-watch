import type { Repositories } from '../repositories/index.js';
import type { InsightRow } from '../repositories/insight-repository.js';
import {
  type InsightBucket,
  type InsightQuery,
  type Insights,
  insightsSchema,
} from '../shared/index.js';

function dayKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function buildInsights(rows: InsightRow[], from: Date, to: Date): Insights {
  const buckets = new Map<string, InsightBucket>();
  const days = Math.round(
    (Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()) -
      Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())) /
      86_400_000,
  );
  for (let offset = 0; offset <= days; offset += 1) {
    const date = new Date(from.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
    buckets.set(date, { date, total: 0, significant: 0, minor: 0, noise: 0 });
  }

  const byClassification = { significant: 0, minor: 0, noise: 0 };
  const competitors = new Map<string, { name: string; changes: number; significant: number }>();
  // The repository applies the lower bound; future-dated rows must not inflate totals.
  const inWindow = rows.filter((row) => row.detectedAt >= from && row.detectedAt <= to);
  for (const row of inWindow) {
    const key = dayKey(row.detectedAt);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.total += 1;
      bucket[
        row.classification === 'significant' || row.classification === 'minor'
          ? row.classification
          : 'noise'
      ] += 1;
    }
    if (row.classification === 'significant') byClassification.significant += 1;
    else if (row.classification === 'minor') byClassification.minor += 1;
    else byClassification.noise += 1;
    const current = competitors.get(row.competitorId) ?? {
      name: row.competitor.name,
      changes: 0,
      significant: 0,
    };
    current.changes += 1;
    if (row.classification === 'significant') current.significant += 1;
    competitors.set(row.competitorId, current);
  }

  const topCompetitors = [...competitors.entries()]
    .map(([competitorId, value]) => ({ competitorId, ...value }))
    .sort(
      (a, b) =>
        b.changes - a.changes || b.significant - a.significant || a.name.localeCompare(b.name),
    )
    .slice(0, 5);

  return insightsSchema.parse({
    from: from.toISOString(),
    to: to.toISOString(),
    totalChanges: inWindow.length,
    significantChanges: byClassification.significant,
    activeCompetitors: competitors.size,
    byClassification,
    buckets: [...buckets.values()],
    topCompetitors,
  });
}

export class InsightService {
  constructor(private readonly repositories: Repositories) {}

  async get(query: InsightQuery) {
    const to = new Date();
    const from = new Date(
      Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() - query.days + 1),
    );
    const rows = await this.repositories.insights.since(query.companyId, from);
    return buildInsights(rows, from, to);
  }
}
