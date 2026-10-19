import { describe, expect, it } from 'vitest';

import { mockClassification, parseClassification } from './classification-service.js';
import { diffContent } from './diff-service.js';

describe('classification output', () => {
  it('accepts the documented structured result and rejects invalid model output', () => {
    expect(
      parseClassification({
        classification: 'significant',
        reasoning: 'The Pro price rose by $10.',
      }).classification,
    ).toBe('significant');
    expect(() =>
      parseClassification({ classification: 'critical', reasoning: 'Anything' }),
    ).toThrow();
    expect(() => parseClassification({ classification: 'minor', reasoning: '' })).toThrow();
    expect(() =>
      parseClassification({
        classification: 'noise',
        reasoning: 'Cosmetic',
        extra: 'hallucinated',
      }),
    ).toThrow();
  });

  it('distinguishes pricing changes, ordinary copy, and volatile counters in mock mode', () => {
    expect(mockClassification(diffContent('Pro $49', 'Pro $59'), 'pricing').classification).toBe(
      'significant',
    );
    expect(
      mockClassification(diffContent('Welcome', 'Welcome, teams'), 'other').classification,
    ).toBe('minor');
    expect(
      mockClassification(diffContent('Last updated: Monday', 'Last updated: Tuesday'), 'other')
        .classification,
    ).toBe('noise');
    expect(mockClassification(diffContent('Same', ' Same '), 'other').classification).toBe('noise');
  });

  it('does not assert strategic significance from a truncated diff', () => {
    expect(
      mockClassification(
        {
          hasChanges: true,
          truncated: true,
          patch: '+Enterprise $999',
          addedLines: null,
          removedLines: null,
        },
        'pricing',
      ).classification,
    ).toBe('minor');
  });
});
