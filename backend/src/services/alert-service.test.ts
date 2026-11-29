import { describe, expect, it } from 'vitest';

import type { AlertRule, Change } from '../shared/index.js';
import { ruleMatches } from './alert-service.js';

const id = '11111111-1111-4111-8111-111111111111';

function rule(overrides: Partial<AlertRule> = {}): AlertRule {
  return {
    id,
    companyId: id,
    competitorId: null,
    name: 'Significant changes',
    classification: 'significant',
    keyword: null,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function change(overrides: Partial<Change> = {}): Change {
  return {
    id,
    competitorId: id,
    pageId: id,
    agentRunId: id,
    previousSnapshotId: null,
    currentSnapshotId: id,
    summary: 'Competitor launched a new plan',
    diff: '- old\n+ new',
    classification: 'significant',
    reasoning: 'New pricing appeared on the page',
    impact: 'May undercut our pricing',
    recommendation: 'Review positioning',
    detectedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('alert rule matching', () => {
  it('requires the classification to match', () => {
    expect(ruleMatches(rule(), change())).toBe(true);
    expect(ruleMatches(rule(), change({ classification: 'minor' }))).toBe(false);
  });

  it('scopes rules to one competitor when configured', () => {
    expect(ruleMatches(rule({ competitorId: id }), change(), id)).toBe(true);
    expect(ruleMatches(rule({ competitorId: id }), change(), 'other')).toBe(false);
  });

  it('matches keywords case-insensitively across summary and analysis text', () => {
    expect(ruleMatches(rule({ keyword: 'PRICING' }), change())).toBe(true);
    expect(ruleMatches(rule({ keyword: 'undercut' }), change())).toBe(true);
    expect(ruleMatches(rule({ keyword: 'unrelated' }), change())).toBe(false);
  });

  it('never fires for a paused rule', () => {
    expect(ruleMatches(rule({ enabled: false }), change())).toBe(false);
  });
});
