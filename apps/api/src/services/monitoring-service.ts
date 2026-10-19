import type { TrackedPage } from '@rivalwatch/shared';

import type { ApiConfig } from '../config/env.js';
import type { ContextService } from '../integrations/context-dev/context-service.js';
import type { Repositories } from '../repositories/index.js';
import { AppError } from '../utils/app-error.js';
import type { TraceContext } from './event-bus.js';

export class MonitoringService {
  constructor(
    private readonly config: ApiConfig,
    private readonly context: ContextService,
    private readonly pages: Repositories['pages'],
  ) {}

  async ensureMonitor(page: TrackedPage, trace?: TraceContext): Promise<TrackedPage> {
    if (!page.enabled)
      throw new AppError('Enable the page before creating a monitor', 409, 'PAGE_DISABLED');
    if (page.monitorId) return page;
    const callback =
      this.config.CONTEXT_WEBHOOK_URL ??
      (this.config.MOCK_CONTEXT ? `${this.config.API_PUBLIC_URL}/webhooks/context` : undefined);
    if (!callback)
      throw new AppError(
        'Set CONTEXT_WEBHOOK_URL before creating a monitor',
        400,
        'WEBHOOK_NOT_CONFIGURED',
      );
    const webhook = new URL(callback);
    webhook.searchParams.set('pageId', page.id);
    const result = await this.context.createMonitor(
      { name: `${page.kind}: ${page.url}`.slice(0, 200), url: page.url, webhookUrl: webhook.href },
      trace,
    );
    return this.pages.setMonitor(page.id, result.id, result.secret);
  }

  async removeMonitor(page: TrackedPage) {
    if (!page.monitorId) return;
    if (!page.monitorId.startsWith('mock_monitor_'))
      await this.context.deleteMonitor(page.monitorId);
    await this.pages.clearMonitor(page.id);
  }

  async setActive(page: TrackedPage, active: boolean) {
    if (page.monitorId && !page.monitorId.startsWith('mock_monitor_'))
      await this.context.setMonitorActive(page.monitorId, active);
  }
}
