import type { PrismaClient } from '../generated/prisma/client.js';
import {
  type AlertRule,
  type AlertRuleCreate,
  alertRuleSchema,
  type AlertRuleUpdate,
} from '../shared/index.js';
import { toDto } from './serialize.js';

export const defaultAlertRuleName = 'Significant changes';

export class AlertRuleRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(companyId?: string, limit = 50, offset = 0) {
    const rows = await this.db.alertRule.findMany({
      where: companyId ? { companyId } : {},
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => toDto(alertRuleSchema, row));
  }

  async get(id: string) {
    const row = await this.db.alertRule.findUnique({ where: { id } });
    return row ? toDto(alertRuleSchema, row) : null;
  }

  async create(input: AlertRuleCreate) {
    return toDto(
      alertRuleSchema,
      await this.db.alertRule.create({
        data: {
          companyId: input.companyId,
          competitorId: input.competitorId ?? null,
          name: input.name,
          classification: input.classification,
          keyword: input.keyword ?? null,
          enabled: input.enabled,
        },
      }),
    );
  }

  /** Idempotent onboarding default so new workspaces get alerts without extra configuration. */
  async ensureDefault(companyId: string): Promise<AlertRule> {
    const existing = await this.db.alertRule.findUnique({
      where: { companyId_name: { companyId, name: defaultAlertRuleName } },
    });
    if (existing) return toDto(alertRuleSchema, existing);
    return this.create({
      companyId,
      name: defaultAlertRuleName,
      classification: 'significant',
      enabled: true,
    });
  }

  async update(id: string, input: AlertRuleUpdate) {
    return toDto(
      alertRuleSchema,
      await this.db.alertRule.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.competitorId !== undefined ? { competitorId: input.competitorId } : {}),
          ...(input.classification !== undefined ? { classification: input.classification } : {}),
          ...(input.keyword !== undefined ? { keyword: input.keyword } : {}),
          ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        },
      }),
    );
  }

  async delete(id: string) {
    await this.db.alertRule.delete({ where: { id } });
  }
}
