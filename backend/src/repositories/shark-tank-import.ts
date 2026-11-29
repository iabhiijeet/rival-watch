import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { apiDirectory } from '../config/database.js';
import type { Prisma } from '../generated/prisma/client.js';
import { type PrismaClient } from '../generated/prisma/client.js';
import { categorizeStartup } from './shark-tank-taxonomy.js';

export const sharkTankCsvPath = join(apiDirectory, 'data', 'shark-tank-india.csv');
export const sharkTankSourceUrl = 'https://github.com/satya-thirumani/shark-tank-india';

type StartupRow = Prisma.SharkTankStartupCreateManyInput;

const monthNumbers: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

const investorColumns = [
  ['Namita', 'Namita Investment Amount', 'Namita Investment Equity', 'Namita Debt Amount'],
  ['Vineeta', 'Vineeta Investment Amount', 'Vineeta Investment Equity', 'Vineeta Debt Amount'],
  ['Anupam', 'Anupam Investment Amount', 'Anupam Investment Equity', 'Anupam Debt Amount'],
  ['Aman', 'Aman Investment Amount', 'Aman Investment Equity', 'Aman Debt Amount'],
  ['Peyush', 'Peyush Investment Amount', 'Peyush Investment Equity', 'Peyush Debt Amount'],
  ['Ritesh', 'Ritesh Investment Amount', 'Ritesh Investment Equity', 'Ritesh Debt Amount'],
  ['Amit', 'Amit Investment Amount', 'Amit Investment Equity', 'Amit Debt Amount'],
  ['Guest', 'Guest Investment Amount', 'Guest Investment Equity', 'Guest Debt Amount'],
] as const;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\r' || character === '\n') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  if (field || row.length) {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  return rows;
}

function numberValue(value: string) {
  const cleaned = value.replace(/[^0-9eE+-.]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '+' || cleaned === '.') return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function integerValue(value: string) {
  const parsed = numberValue(value);
  return parsed === null ? null : Math.trunc(parsed);
}

function booleanValue(value: string) {
  const normalized = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'y'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'n'].includes(normalized)) return false;
  return null;
}

function dateValue(value: string) {
  const match = /^(?<day>\d{1,2})-(?<month>[A-Za-z]{3})-(?<year>\d{2}|\d{4})$/.exec(value.trim());
  if (!match?.groups) return null;
  const { day, month: monthName, year: rawYear } = match.groups;
  if (!day || !monthName || !rawYear) return null;
  const month = monthNumbers[monthName[0]?.toUpperCase() + monthName.slice(1).toLowerCase()];
  if (month === undefined) return null;
  const year = rawYear.length === 2 ? 2_000 + Number(rawYear) : Number(rawYear);
  const date = new Date(Date.UTC(year, month, Number(day)));
  return Number.isNaN(date.getTime()) ? null : date;
}

function textValue(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function stableId(season: number, pitchNumber: number, startupName: string) {
  const hash = createHash('sha256')
    .update(`${season}:${pitchNumber}:${startupName.toLowerCase()}`)
    .digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export function parseSharkTankCsv(csv: string): StartupRow[] {
  const [headerRow, ...dataRows] = parseCsv(csv.replace(/^\uFEFF/, ''));
  if (!headerRow) throw new Error('The Shark Tank CSV is empty');
  const columns = new Map(headerRow.map((header, index) => [header.trim(), index]));
  const get = (row: string[], column: string) => {
    const index = columns.get(column);
    return index === undefined ? '' : (row[index] ?? '').trim();
  };

  return dataRows.flatMap((row) => {
    const startupName = textValue(get(row, 'Startup Name'));
    const season = integerValue(get(row, 'Season Number'));
    if (!startupName || season === null) return [];

    const pitchNumber = integerValue(get(row, 'Pitch Number')) ?? 0;
    const royalty = numberValue(get(row, 'Royalty Percentage'));
    const sharks = investorColumns
      .map(([name, amountColumn, equityColumn, debtColumn]) => ({
        name,
        amountLakhs: numberValue(get(row, amountColumn)),
        equity: numberValue(get(row, equityColumn)),
        debtLakhs: numberValue(get(row, debtColumn)),
      }))
      .filter(
        (investor) =>
          (investor.amountLakhs ?? 0) > 0 ||
          (investor.equity ?? 0) > 0 ||
          (investor.debtLakhs ?? 0) > 0,
      );

    return [
      {
        id: stableId(season, pitchNumber, startupName),
        startupName,
        season,
        ...(integerValue(get(row, 'Episode Number')) === null
          ? {}
          : { episodeNumber: integerValue(get(row, 'Episode Number')) }),
        pitchNumber,
        seasonStart: dateValue(get(row, 'Season Start')),
        seasonEnd: dateValue(get(row, 'Season End')),
        originalAirDate: dateValue(get(row, 'Original Air Date')),
        episodeTitle: textValue(get(row, 'Episode Title')),
        anchor: textValue(get(row, 'Anchor')),
        industry: textValue(get(row, 'Industry')),
        ideaCategories: categorizeStartup({
          startupName,
          industry: textValue(get(row, 'Industry')),
          businessDescription: textValue(get(row, 'Business Description')),
        }),
        businessDescription: textValue(get(row, 'Business Description')),
        companyWebsite: textValue(get(row, 'Company Website')),
        startedIn: integerValue(get(row, 'Started in')),
        foundersCity: textValue(get(row, 'Pitchers City')),
        foundersState: textValue(get(row, 'Pitchers State')),
        yearlyRevenueLakhs: numberValue(get(row, 'Yearly Revenue')),
        monthlySalesLakhs: numberValue(get(row, 'Monthly Sales')),
        grossMargin: numberValue(get(row, 'Gross Margin')),
        netMargin: numberValue(get(row, 'Net Margin')),
        ebitda: numberValue(get(row, 'EBITDA')),
        cashBurn: textValue(get(row, 'Cash Burn')),
        skus: integerValue(get(row, 'SKUs')),
        hasPatents: booleanValue(get(row, 'Has Patents')),
        bootstrapped: booleanValue(get(row, 'Bootstrapped')),
        originalAskLakhs: numberValue(get(row, 'Original Ask Amount')),
        askEquity: numberValue(get(row, 'Original Offered Equity')),
        requestedValuation: numberValue(get(row, 'Valuation Requested')),
        receivedOffer: booleanValue(get(row, 'Received Offer')),
        acceptedOffer: booleanValue(get(row, 'Accepted Offer')),
        dealAmountLakhs: numberValue(get(row, 'Total Deal Amount')),
        dealEquity: numberValue(get(row, 'Total Deal Equity')),
        dealDebtLakhs: numberValue(get(row, 'Total Deal Debt')),
        debtInterest: numberValue(get(row, 'Debt Interest')),
        dealValuation: numberValue(get(row, 'Deal Valuation')),
        sharks: toJsonColumn(sharks),
        dealConditions: booleanValue(get(row, 'Deal Has Conditions')),
        royaltyDeal: royalty === null ? null : royalty > 0,
        advisoryEquity: numberValue(get(row, 'Advisory Shares Equity')),
        guestInvestorName: textValue(get(row, 'Invested Guest Name')),
        allGuestNames: textValue(get(row, 'All Guest Names')),
        sourceUrl: sharkTankSourceUrl,
      } satisfies StartupRow,
    ];
  });
}

function toJsonColumn(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function importSharkTankStartups(
  db: PrismaClient,
  csv = readFileSync(sharkTankCsvPath, 'utf8'),
) {
  const rows = parseSharkTankCsv(csv);
  if (rows.length === 0) throw new Error('No Shark Tank startups were found in the CSV');

  const existing = await db.sharkTankStartup.count();
  if (existing >= rows.length) return existing;

  // Bounded batches avoid one large statement; no interactive transaction is needed.
  for (let offset = 0; offset < rows.length; offset += 100) {
    await db.sharkTankStartup.createMany({
      data: rows.slice(offset, offset + 100),
      skipDuplicates: true,
    });
  }
  await backfillSharkTankIdeaCategories(db);
  return db.sharkTankStartup.count();
}

/** Tag rows that were imported before the taxonomy existed; skips already-tagged rows. */
export async function backfillSharkTankIdeaCategories(db: PrismaClient) {
  const rows = await db.sharkTankStartup.findMany({
    where: { ideaCategories: { isEmpty: true } },
    select: { id: true, startupName: true, industry: true, businessDescription: true },
  });
  for (let offset = 0; offset < rows.length; offset += 50) {
    await Promise.all(
      rows.slice(offset, offset + 50).map((row) =>
        db.sharkTankStartup.update({
          where: { id: row.id },
          data: { ideaCategories: categorizeStartup(row) },
        }),
      ),
    );
  }
  return rows.length;
}
