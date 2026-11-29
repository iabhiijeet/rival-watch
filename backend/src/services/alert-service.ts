import type { Repositories } from '../repositories/index.js';
import {
  type AlertRule,
  type AlertRuleCreate,
  type AlertRuleUpdate,
  type Change,
  type Notification,
  type TrackedPage,
} from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

export function ruleMatches(
  rule: AlertRule,
  change: Change,
  competitorId?: string,
  keywordText = [
    change.summary,
    change.reasoning,
    change.impact ?? '',
    change.recommendation ?? '',
    change.diff,
  ].join('\n'),
): boolean {
  if (!rule.enabled) return false;
  if (rule.classification !== change.classification) return false;
  if (rule.competitorId && rule.competitorId !== competitorId) return false;
  if (!rule.keyword) return true;
  return keywordText.toLowerCase().includes(rule.keyword.toLowerCase());
}

export class AlertService {
  constructor(private readonly repositories: Repositories) {}

  async ensureDefaultRule(companyId: string) {
    await this.repositories.alertRules.ensureDefault(companyId);
  }

  async evaluate(change: Change, page: TrackedPage): Promise<number> {
    const competitor = await this.repositories.competitors.get(page.competitorId);
    if (!competitor) return 0;
    const rules = await this.repositories.alertRules.list(competitor.companyId, 100);
    let created = 0;
    for (const rule of rules) {
      if (!ruleMatches(rule, change, competitor.id)) continue;
      await this.repositories.notifications.create({
        companyId: competitor.companyId,
        alertRuleId: rule.id,
        changeId: change.id,
        competitorId: competitor.id,
        title: `${competitor.name}: ${change.classification} change`,
        body: change.summary,
        classification: change.classification,
      });
      created += 1;
    }
    return created;
  }

  listRules(companyId?: string, limit = 50, offset = 0) {
    return this.repositories.alertRules.list(companyId, limit, offset);
  }

  async createRule(input: AlertRuleCreate) {
    await this.requireCompany(input.companyId);
    if (input.competitorId) await this.requireCompetitor(input.competitorId, input.companyId);
    return this.repositories.alertRules.create(input);
  }

  async updateRule(id: string, input: AlertRuleUpdate) {
    const rule = await this.repositories.alertRules.get(id);
    if (!rule) throw new AppError('Alert rule not found', 404, 'NOT_FOUND');
    if (input.competitorId)
      await this.requireCompetitor(input.competitorId, rule.companyId, rule.competitorId);
    return this.repositories.alertRules.update(id, input);
  }

  async deleteRule(id: string) {
    if (!(await this.repositories.alertRules.get(id)))
      throw new AppError('Alert rule not found', 404, 'NOT_FOUND');
    await this.repositories.alertRules.delete(id);
  }

  listNotifications(input: {
    companyId?: string;
    unreadOnly?: boolean;
    limit?: number;
    offset?: number;
  }) {
    return this.repositories.notifications.list(input);
  }

  unreadCount(companyId?: string) {
    return this.repositories.notifications.unreadCount(companyId);
  }

  async markRead(id: string, companyId?: string) {
    if (!(await this.repositories.notifications.markRead(id, companyId)))
      throw new AppError('Notification not found', 404, 'NOT_FOUND');
  }

  async markAllRead(companyId?: string) {
    return this.repositories.notifications.markAllRead(companyId);
  }

  async requireCompany(id: string) {
    if (!(await this.repositories.companies.get(id)))
      throw new AppError('Company not found', 404, 'NOT_FOUND');
  }

  private async requireCompetitor(id: string, companyId: string, allowId?: string | null) {
    if (allowId === id) return;
    const competitor = await this.repositories.competitors.get(id);
    if (!competitor || competitor.companyId !== companyId)
      throw new AppError('Competitor not found in this workspace', 404, 'NOT_FOUND');
  }
}

export type { AlertRule, Notification };
