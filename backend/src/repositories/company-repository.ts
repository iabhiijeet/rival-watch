import { companySchema, type JsonValue } from '@rivalwatch/shared';

import type { PrismaClient } from '../generated/prisma/client.js';
import { databaseJson, toDto } from './serialize.js';

export class CompanyRepository {
  constructor(private readonly db: PrismaClient) {}

  async list() {
    return (await this.db.company.findMany({ orderBy: { createdAt: 'asc' } })).map((row) =>
      toDto(companySchema, row),
    );
  }

  async get(id: string) {
    const row = await this.db.company.findUnique({ where: { id } });
    return row ? toDto(companySchema, row) : null;
  }

  async upsert(input: {
    name: string;
    websiteUrl: string;
    description: string | null;
    brand: JsonValue;
    id?: string;
  }) {
    const data = { ...input, brand: databaseJson(input.brand) };
    return toDto(
      companySchema,
      await this.db.company.upsert({
        where: { websiteUrl: input.websiteUrl },
        create: data,
        update: { name: input.name, description: input.description, brand: data.brand },
      }),
    );
  }
}
