import { describe, expect, it } from 'vitest';

import type { InsightRow } from '../repositories/insight-repository.js';
import { buildInsights } from './insight-service.js';

const competitorId = '11111111-1111-4111-8111-111111111111';
const otherCompetitorId = '22222222-2222-4222-8222-222222222222';
const from = new Date('2026-01-01T00:00:00.000Z');
const to = new Date('2026-01-03T23:59:59.999Z');

function row(classification: string, date: string, name = 'Alpha', id = competitorId): InsightRow {
  return {
    competitorId: id,
    classification,
    detectedAt: new Date(date),
    competitor: { name },
  };
}

describe('buildInsights', () => {
  it('includes empty days and buckets changes by classification', () => {
    const insights = buildInsights(
      [row('significant', '2026-01-01T12:00:00.000Z'), row('minor', '2026-01-03T08:00:00.000Z')],
      from,
      to,
    );
    expect(insights.buckets.map((bucket) => bucket.date)).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
    ]);
    expect(insights.byClassification).toEqual({ significant: 1, minor: 1, noise: 0 });
    expect(insights.totalChanges).toBe(2);
    expect(insights.significantChanges).toBe(1);
    expect(insights.activeCompetitors).toBe(1);
  });

  it('ignores changes outside the window and ranks competitors by volume', () => {
    const insights = buildInsights(
      [
        row('noise', '2025-12-31T23:00:00.000Z'),
        row('noise', '2026-01-02T01:00:00.000Z', 'Alpha'),
        row('noise', '2026-01-02T02:00:00.000Z', 'Alpha'),
        row('significant', '2026-01-02T03:00:00.000Z', 'Beta', otherCompetitorId),
      ],
      from,
      to,
    );
    expect(insights.totalChanges).toBe(3);
    expect(insights.topCompetitors.map((item) => item.name)).toEqual(['Alpha', 'Beta']);
    expect(insights.topCompetitors[0]?.changes).toBe(2);
  });

  it('handles an empty window without dividing by zero', () => {
    const insights = buildInsights([], from, from);
    expect(insights.buckets).toHaveLength(1);
    expect(insights.topCompetitors).toEqual([]);
  });
});
