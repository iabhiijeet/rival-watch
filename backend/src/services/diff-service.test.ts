import { describe, expect, it } from 'vitest';

import { diffContent, normalizeContent } from './diff-service.js';

describe('content diffing', () => {
  it('ignores CRLF, blank lines, and cosmetic whitespace', () => {
    expect(normalizeContent(' # Plans\r\n\r\nPro:  $49\t/month  ')).toBe(
      '# Plans\nPro: $49 /month',
    );
    expect(diffContent('# Plans\nPro: $49', '  # Plans\r\n\nPro:  $49  ').hasChanges).toBe(false);
  });

  it('retains a reviewable patch and counts additions/removals', () => {
    const result = diffContent(
      '# Plans\nPro: $49/month',
      '# Plans\nPro: $59/month\nSOC 2 included',
    );
    expect(result).toMatchObject({
      hasChanges: true,
      addedLines: 2,
      removedLines: 1,
      truncated: false,
    });
    expect(result.patch).toContain('-Pro: $49/month');
    expect(result.patch).toContain('+Pro: $59/month');
  });

  it('bounds work on large inputs and exposes incomplete evidence', () => {
    const result = diffContent('a'.repeat(150_000), `${'a'.repeat(150_000)} changed`);
    expect(result).toMatchObject({
      hasChanges: true,
      truncated: true,
      addedLines: null,
      removedLines: null,
    });
    expect(result.patch.length).toBeLessThan(9_000);
  });
});
