import type { Change } from '@rivalwatch/shared';
import { describe, expect, it } from 'vitest';

import { changesCsv, escapeCsv } from './export';

const id = '11111111-1111-4111-8111-111111111111';

function change(overrides: Partial<Change> = {}): Change {
  return {
    id,
    competitorId: id,
    pageId: id,
    agentRunId: id,
    previousSnapshotId: null,
    currentSnapshotId: id,
    summary: 'New plan, new price',
    diff: '- old\n+ new',
    classification: 'significant',
    reasoning: 'Pricing page changed',
    impact: 'Price pressure',
    recommendation: 'Respond with a bundle',
    detectedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('CSV export', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(escapeCsv('plain')).toBe('plain');
    expect(escapeCsv('a,b')).toBe('"a,b"');
    expect(escapeCsv('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsv('one\ntwo')).toBe('"one\ntwo"');
    expect(escapeCsv(null)).toBe('');
  });

  it('emits a header and one row per change with escaped values', () => {
    const csv = changesCsv([change(), change({ summary: 'Quoted, "launch"', impact: null })]);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('detectedAt,competitorId,pageId,classification,summary');
    expect(lines[1]).toContain('"New plan, new price"');
    expect(lines[2]).toContain('"Quoted, ""launch"""');
  });
});
