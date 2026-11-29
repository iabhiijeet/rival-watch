import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { parseSharkTankCsv } from './shark-tank-import.js';

describe('parseSharkTankCsv', () => {
  it('parses quoted names, dates, bools, deal values, and shark investments', () => {
    const csv = [
      'Season Number,Startup Name,Pitch Number,Industry,Company Website,Original Ask Amount,Accepted Offer,Total Deal Amount,Total Deal Equity,Total Deal Debt,Original Air Date,Royalty Percentage,Invested Guest Name,Namita Investment Amount,Namita Investment Equity',
      '1,"Acme, Foods",1,Food and Beverage,https://acme.example,50,1,75,15,5,20-Dec-21,2,Ashneer Grover,50,10',
    ].join('\n');

    const [startup] = parseSharkTankCsv(csv);
    if (!startup) throw new Error('Expected one parsed startup');

    expect(startup).toMatchObject({
      startupName: 'Acme, Foods',
      season: 1,
      pitchNumber: 1,
      industry: 'Food and Beverage',
      ideaCategories: expect.arrayContaining(['Food & Beverage']),
      originalAskLakhs: 50,
      acceptedOffer: true,
      dealAmountLakhs: 75,
      dealEquity: 15,
      dealDebtLakhs: 5,
      royaltyDeal: true,
      guestInvestorName: 'Ashneer Grover',
    });
    expect(new Date(startup.originalAirDate ?? '').toISOString()).toBe('2021-12-20T00:00:00.000Z');
    expect(startup.sharks).toEqual([
      { name: 'Namita', amountLakhs: 50, equity: 10, debtLakhs: null },
    ]);
    expect(z.uuid().safeParse(startup.id).success).toBe(true);
  });

  it('rejects an empty CSV without startup data', () => {
    expect(parseSharkTankCsv('Season Number,Startup Name\n\n')).toEqual([]);
  });
});
