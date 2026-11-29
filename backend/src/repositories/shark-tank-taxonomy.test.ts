import { describe, expect, it } from 'vitest';

import { categorizeStartup } from './shark-tank-taxonomy.js';

describe('categorizeStartup', () => {
  it('adds specific idea tags before the broad industry tag', () => {
    const categories = categorizeStartup({
      startupName: 'Protein Bowl',
      industry: 'Food and Beverage',
      businessDescription: 'An AI-powered platform for vegan protein snacks and delivery.',
    });

    expect(categories[0]).toBe('AI & Automation');
    expect(categories).toContain('Functional Foods');
    expect(categories).toContain('Snacks & Ready-to-Eat');
    expect(categories.at(-1)).toBe('Food & Beverage');
  });

  it('always returns at least one category, even with no description', () => {
    expect(
      categorizeStartup({
        startupName: 'Mystery Ventures',
        industry: null,
        businessDescription: null,
      }),
    ).toEqual(['Other Ventures']);
  });
});
