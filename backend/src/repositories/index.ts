import type { PrismaClient } from '../generated/prisma/client.js';
import { AgentRunRepository } from './agent-run-repository.js';
import { AlertRuleRepository } from './alert-rule-repository.js';
import { BattlecardRepository } from './battlecard-repository.js';
import { ChangeRepository } from './change-repository.js';
import { CompanyRepository } from './company-repository.js';
import { CompetitorRepository } from './competitor-repository.js';
import { EventRepository } from './event-repository.js';
import { InsightRepository } from './insight-repository.js';
import { NotificationRepository } from './notification-repository.js';
import { ScheduleRepository } from './schedule-repository.js';
import { ScrapeCacheRepository } from './scrape-cache-repository.js';
import { SharkTankRepository } from './shark-tank-repository.js';
import { SnapshotRepository } from './snapshot-repository.js';
import { TrackedPageRepository } from './tracked-page-repository.js';
import { UsageRepository } from './usage-repository.js';

export function createRepositories(db: PrismaClient) {
  return {
    companies: new CompanyRepository(db),
    competitors: new CompetitorRepository(db),
    pages: new TrackedPageRepository(db),
    snapshots: new SnapshotRepository(db),
    changes: new ChangeRepository(db),
    battlecards: new BattlecardRepository(db),
    runs: new AgentRunRepository(db),
    events: new EventRepository(db),
    usage: new UsageRepository(db),
    cache: new ScrapeCacheRepository(db),
    alertRules: new AlertRuleRepository(db),
    notifications: new NotificationRepository(db),
    schedules: new ScheduleRepository(db),
    insights: new InsightRepository(db),
    sharkTank: new SharkTankRepository(db),
  };
}
export type Repositories = ReturnType<typeof createRepositories>;
