import type { PrismaClient } from '../generated/prisma/client.js';
import type { Classification } from '../shared/index.js';

export type InsightRow = {
  competitorId: string;
  classification: string;
  detectedAt: Date;
  competitor: { name: string };
};

export class InsightRepository {
  constructor(private readonly db: PrismaClient) {}

  async since(companyId: string | undefined, since: Date): Promise<InsightRow[]> {
    const rows = await this.db.change.findMany({
      where: {
        detectedAt: { gte: since },
        ...(companyId ? { competitor: { companyId } } : {}),
      },
      select: {
        competitorId: true,
        classification: true,
        detectedAt: true,
        competitor: { select: { name: true } },
      },
      orderBy: { detectedAt: 'asc' },
    });
    return rows.map((row) => ({ ...row, classification: row.classification as Classification }));
  }
}
