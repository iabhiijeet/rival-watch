import type { PrismaClient } from '../generated/prisma/client.js';
import { type Classification, type Notification, notificationSchema } from '../shared/index.js';
import { toDto } from './serialize.js';

export type NotificationCreate = {
  companyId: string;
  alertRuleId: string;
  changeId: string;
  competitorId: string;
  title: string;
  body: string;
  classification?: Classification;
};

export class NotificationRepository {
  constructor(private readonly db: PrismaClient) {}

  async list(
    input: {
      companyId?: string;
      unreadOnly?: boolean;
      limit?: number;
      offset?: number;
    } = {},
  ) {
    const rows = await this.db.notification.findMany({
      where: {
        ...(input.companyId ? { companyId: input.companyId } : {}),
        ...(input.unreadOnly ? { readAt: null } : {}),
      },
      take: input.limit ?? 50,
      skip: input.offset ?? 0,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => toDto(notificationSchema, row));
  }

  async unreadCount(companyId?: string) {
    return this.db.notification.count({
      where: { ...(companyId ? { companyId } : {}), readAt: null },
    });
  }

  /** The compound unique key makes repeated analysis retries safe. */
  async create(input: NotificationCreate): Promise<Notification> {
    return toDto(
      notificationSchema,
      await this.db.notification.upsert({
        where: {
          alertRuleId_changeId: {
            alertRuleId: input.alertRuleId,
            changeId: input.changeId,
          },
        },
        create: {
          companyId: input.companyId,
          alertRuleId: input.alertRuleId,
          changeId: input.changeId,
          competitorId: input.competitorId,
          title: input.title,
          body: input.body,
          classification: input.classification ?? null,
        },
        update: {},
      }),
    );
  }

  async markRead(id: string, companyId?: string) {
    const result = await this.db.notification.updateMany({
      where: { id, ...(companyId ? { companyId } : {}) },
      data: { readAt: new Date() },
    });
    return result.count > 0;
  }

  async markAllRead(companyId?: string) {
    const result = await this.db.notification.updateMany({
      where: { ...(companyId ? { companyId } : {}), readAt: null },
      data: { readAt: new Date() },
    });
    return result.count;
  }
}
