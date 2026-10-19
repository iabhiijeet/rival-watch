import {
  type CompetitorCreate,
  competitorSchema,
  type CompetitorUpdate,
  type JsonValue,
} from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { databaseJson, toDto } from './serialize.js';

export class CompetitorRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(companyId?: string, limit = 50, offset = 0) {
    const rows = await this.db.competitor.findMany({
      where: companyId ? { companyId } : {},
      take: limit,
      skip: offset,
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => toDto(competitorSchema, row));
  }

  async get(id: string) {
    const row = await this.db.competitor.findUnique({ where: { id } });
    return row ? toDto(competitorSchema, row) : null;
  }

  async create(data: CompetitorCreate) {
    return toDto(competitorSchema, await this.db.competitor.create({ data }));
  }

  async upsert(data: CompetitorCreate & { id?: string }) {
    return toDto(
      competitorSchema,
      await this.db.competitor.upsert({
        where: { companyId_websiteUrl: { companyId: data.companyId, websiteUrl: data.websiteUrl } },
        create: data,
        update: { name: data.name, description: data.description },
      }),
    );
  }

  async update(id: string, data: CompetitorUpdate) {
    return toDto(
      competitorSchema,
      await this.db.competitor.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.websiteUrl !== undefined ? { websiteUrl: data.websiteUrl } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
        },
      }),
    );
  }

  async delete(id: string) {
    await this.db.competitor.delete({ where: { id } });
  }
  async setBrand(id: string, brand: JsonValue) {
    return toDto(
      competitorSchema,
      await this.db.competitor.update({ where: { id }, data: { brand: databaseJson(brand) } }),
    );
  }
}
