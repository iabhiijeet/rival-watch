import { z } from 'zod';

import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import {
  sharkInvestorSchema,
  type SharkTankEnrichment,
  sharkTankEnrichmentRecordSchema,
  type SharkTankQuery,
  type SharkTankScenario,
  sharkTankScenarioSchema,
  type SharkTankStartup,
  sharkTankStartupSchema,
  type StartupCompetitor,
  startupCompetitorSchema,
} from '../shared/index.js';
import { databaseJson, toDto, toJson } from './serialize.js';

const investorListSchema = z.array(sharkInvestorSchema);
const competitorListSchema = z.array(startupCompetitorSchema);
const MAX_COMPETITORS = 3;
const COMPETITOR_CACHE_MS = 7 * 24 * 60 * 60 * 1000;

function pendingCompetitorWhere(force: boolean): Prisma.SharkTankStartupWhereInput {
  if (force) return {};
  return {
    OR: [
      { discoveredCompetitors: { equals: Prisma.AnyNull } },
      { discoveredCompetitors: { equals: [] } },
      { competitorsGeneratedAt: null },
      { competitorsGeneratedAt: { lt: new Date(Date.now() - COMPETITOR_CACHE_MS) } },
    ],
    competitorAttempts: { lt: 5 },
  };
}

function toStartup(row: unknown): SharkTankStartup {
  const raw = row as Record<string, unknown>;
  const sharks = investorListSchema.safeParse(raw.sharks);
  const competitors = competitorListSchema.safeParse(raw.discoveredCompetitors);
  const scenario = sharkTankScenarioSchema.safeParse(raw.currentScenario);
  const enrichmentRow = raw.enrichment as
    { profile?: unknown; generatedAt?: unknown } | null | undefined;
  const enrichmentGeneratedAt =
    enrichmentRow?.generatedAt instanceof Date
      ? enrichmentRow.generatedAt.toISOString()
      : enrichmentRow?.generatedAt;
  const enrichment = enrichmentRow?.profile
    ? sharkTankEnrichmentRecordSchema.safeParse({
        profile: enrichmentRow.profile,
        generatedAt: enrichmentGeneratedAt,
        attempts: raw.enrichmentAttempts ?? 0,
        lastError: raw.enrichmentLastError ?? null,
      })
    : null;
  return toDto(sharkTankStartupSchema, {
    ...raw,
    sharks: sharks.success ? sharks.data : [],
    discoveredCompetitors: competitors.success ? competitors.data : [],
    currentScenario: scenario.success ? scenario.data : null,
    enrichment: enrichment?.success ? enrichment.data : null,
  });
}

export class SharkTankRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(input: SharkTankQuery) {
    const where: Prisma.SharkTankStartupWhereInput = {
      ...(input.season ? { season: input.season } : {}),
      ...(input.industry ? { industry: { contains: input.industry, mode: 'insensitive' } } : {}),
      ...(input.ideaCategory ? { ideaCategories: { has: input.ideaCategory } } : {}),
      ...(input.fundedOnly ? { acceptedOffer: true } : {}),
      ...(input.search
        ? {
            OR: [
              { startupName: { contains: input.search, mode: 'insensitive' } },
              { businessDescription: { contains: input.search, mode: 'insensitive' } },
              { industry: { contains: input.search, mode: 'insensitive' } },
              { foundersCity: { contains: input.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.sharkTankStartup.findMany({
        where,
        orderBy: [{ season: 'desc' }, { pitchNumber: 'asc' }],
        take: input.limit,
        skip: input.offset,
      }),
      this.db.sharkTankStartup.count({ where }),
    ]);
    return { data: rows.map(toStartup), total };
  }

  async get(id: string) {
    const row = await this.db.sharkTankStartup.findUnique({
      where: { id },
      include: { enrichment: true },
    });
    return row ? toStartup(row) : null;
  }

  async summary() {
    const [total, funded, seasons, industries, tagged] = await Promise.all([
      this.db.sharkTankStartup.count(),
      this.db.sharkTankStartup.count({ where: { acceptedOffer: true } }),
      this.db.sharkTankStartup.groupBy({
        by: ['season'],
        _count: { _all: true },
        orderBy: { season: 'asc' },
      }),
      this.db.sharkTankStartup.groupBy({
        by: ['industry'],
        _count: { _all: true },
        orderBy: { industry: 'asc' },
      }),
      this.db.sharkTankStartup.findMany({ select: { ideaCategories: true } }),
    ]);
    const ideaCounts = new Map<string, number>();
    for (const row of tagged)
      for (const category of row.ideaCategories)
        ideaCounts.set(category, (ideaCounts.get(category) ?? 0) + 1);
    return {
      total,
      funded,
      seasons: seasons.map((row) => ({ season: row.season, count: row._count._all })),
      industries: industries
        .filter((row): row is { industry: string; _count: { _all: number } } =>
          Boolean(row.industry),
        )
        .map((row) => ({ name: row.industry, count: row._count._all }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12),
      ideaCategories: [...ideaCounts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 16),
    };
  }

  async saveCompetitors(id: string, competitors: StartupCompetitor[], generatedAt: Date) {
    await this.db.sharkTankStartup.update({
      where: { id },
      data: {
        discoveredCompetitors: databaseJson(
          toJson(competitors.slice(0, MAX_COMPETITORS)),
        ) as Prisma.InputJsonValue,
        competitorsGeneratedAt: generatedAt,
        competitorAttempts: 0,
        competitorLastError: null,
      },
    });
  }

  async saveScenario(id: string, scenario: SharkTankScenario, generatedAt: Date) {
    await this.db.sharkTankStartup.update({
      where: { id },
      data: {
        currentScenario: databaseJson(toJson(scenario)) as Prisma.InputJsonValue,
        currentScenarioGeneratedAt: generatedAt,
      },
    });
  }

  async saveEnrichment(
    id: string,
    profile: SharkTankEnrichment,
    generatedAt: Date,
    rawAnswer: string | null,
    evidence: unknown,
  ) {
    const profileJson = databaseJson(toJson(profile)) as Prisma.InputJsonValue;
    const evidenceJson = databaseJson(toJson(evidence)) as Prisma.InputJsonValue;
    await this.db.sharkTankEnrichment.upsert({
      where: { startupId: id },
      create: {
        startupId: id,
        profile: profileJson,
        rawAnswer,
        evidence: evidenceJson,
        generatedAt,
      },
      update: {
        profile: profileJson,
        rawAnswer,
        evidence: evidenceJson,
        generatedAt,
      },
    });
    await this.db.sharkTankStartup.update({
      where: { id },
      data: { enrichmentAttempts: 0, enrichmentLastError: null },
    });
  }

  async recordEnrichmentFailure(id: string, message: string) {
    await this.db.sharkTankStartup.update({
      where: { id },
      data: {
        enrichmentAttempts: { increment: 1 },
        enrichmentLastError: message.slice(0, 2000),
      },
    });
  }

  async listEnrichmentCandidates(limit: number, force: boolean) {
    return this.db.sharkTankStartup.findMany({
      where: force ? {} : { enrichment: null, enrichmentAttempts: { lt: 5 } },
      orderBy: [{ season: 'desc' }, { pitchNumber: 'asc' }],
      take: limit,
      select: { id: true, startupName: true },
    });
  }

  async enrichmentStatus() {
    const [total, enriched, failed] = await Promise.all([
      this.db.sharkTankStartup.count(),
      this.db.sharkTankStartup.count({ where: { enrichment: { isNot: null } } }),
      this.db.sharkTankStartup.count({
        where: { enrichment: null, enrichmentLastError: { not: null } },
      }),
    ]);
    return { total, enriched, failed, pending: total - enriched - failed };
  }

  async listCompetitorCandidates(limit: number, force: boolean) {
    return this.db.sharkTankStartup.findMany({
      where: pendingCompetitorWhere(force),
      orderBy: [{ season: 'desc' }, { pitchNumber: 'asc' }],
      take: limit,
      select: { id: true, startupName: true },
    });
  }

  async competitorStatus() {
    const [total, withCompetitors, pending] = await Promise.all([
      this.db.sharkTankStartup.count(),
      this.db.sharkTankStartup.count({
        where: {
          discoveredCompetitors: { not: Prisma.AnyNull },
          NOT: { discoveredCompetitors: { equals: [] } },
        },
      }),
      this.db.sharkTankStartup.count({ where: pendingCompetitorWhere(false) }),
    ]);
    return { total, withCompetitors, pending };
  }

  async recordCompetitorFailure(id: string, message: string) {
    await this.db.sharkTankStartup.update({
      where: { id },
      data: {
        competitorAttempts: { increment: 1 },
        competitorLastError: message.slice(0, 2000),
      },
    });
  }
}
