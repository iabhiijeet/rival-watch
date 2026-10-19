import { contextWebhookSchema } from '@rivalwatch/shared';

import type { ApiConfig } from '../config/env.js';
import { verifyContextSignature } from '../integrations/context-dev/webhook-signature.js';
import type { Repositories } from '../repositories/index.js';
import { AppError } from '../utils/app-error.js';
import type { JobService } from './job-service.js';

export type WebhookHeaders = { signature?: string; eventId?: string; eventType?: string };

export class WebhookService {
  constructor(
    private readonly config: ApiConfig,
    private readonly pages: Pick<Repositories['pages'], 'get' | 'signingSecret' | 'findByMonitor'>,
    private readonly jobs: Pick<JobService, 'enqueue'>,
  ) {}

  async accept(rawBody: Buffer, headers: WebhookHeaders, pageId?: string) {
    const requestedPage = pageId ? await this.pages.get(pageId) : null;
    if (pageId && !requestedPage) throw new AppError('Tracked page not found', 404, 'NOT_FOUND');
    const secret = pageId
      ? ((await this.pages.signingSecret(pageId)) ?? this.config.CONTEXT_WEBHOOK_SECRET)
      : this.config.CONTEXT_WEBHOOK_SECRET;
    if (secret || headers.signature) {
      if (
        !secret ||
        !headers.signature ||
        !verifyContextSignature(rawBody, headers.signature, secret)
      )
        throw new AppError('Invalid webhook signature', 401, 'INVALID_SIGNATURE');
    } else if (!this.config.MOCK_CONTEXT) {
      throw new AppError(
        'Signed webhooks are required outside mock mode',
        401,
        'SIGNATURE_REQUIRED',
      );
    }
    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new AppError('Webhook body must be valid JSON', 400, 'INVALID_JSON');
    }
    const parsed = contextWebhookSchema.safeParse(json);
    if (!parsed.success)
      throw new AppError('Invalid Context.dev webhook payload', 400, 'VALIDATION_ERROR');
    const payload = parsed.data;
    if (
      (headers.eventId && headers.eventId !== payload.id) ||
      (headers.eventType && headers.eventType !== payload.event)
    )
      throw new AppError('Webhook headers do not match its payload', 400, 'INVALID_WEBHOOK');
    const page = requestedPage ?? (await this.pages.findByMonitor(payload.data.change.monitor_id));
    if (!page || page.monitorId !== payload.data.change.monitor_id)
      throw new AppError('Unknown monitor', 404, 'UNKNOWN_MONITOR');
    if (!page.enabled) throw new AppError('Tracked page is disabled', 409, 'PAGE_DISABLED');
    if (payload.data.change.url && new URL(payload.data.change.url).href !== new URL(page.url).href)
      throw new AppError('Webhook URL does not match the tracked page', 400, 'INVALID_WEBHOOK');
    const { run, duplicate } = await this.jobs.enqueue(
      { kind: 'analysis', pageId: page.id },
      headers.eventId ?? payload.id,
    );
    return { runId: run.id, duplicate };
  }
}
