import type { AlertRuleUpdate, SharkTankQuery } from '@rivalwatch/shared';
import {
  agentRunResponseSchema,
  alertRuleCreateSchema,
  alertRulesResponseSchema,
  alertRuleUpdateSchema,
  apiErrorResponseSchema,
  authMeResponseSchema,
  authUserResponseSchema,
  battlecardsResponseSchema,
  changesResponseSchema,
  type ChatRequest,
  chatRequestSchema,
  type ChatStreamEvent,
  chatStreamEventSchema,
  checkNowRequestSchema,
  companiesResponseSchema,
  competitorSchema,
  healthResponseSchema,
  insightsResponseSchema,
  loginRequestSchema,
  notificationsResponseSchema,
  onboardingConfirmSchema,
  onboardingRequestSchema,
  schedulesResponseSchema,
  scheduleUpsertSchema,
  sharkTankCompetitorBatchResponseSchema,
  sharkTankCompetitorsResponseSchema,
  sharkTankCompetitorStatusResponseSchema,
  sharkTankEnrichmentBatchResponseSchema,
  sharkTankEnrichmentResponseSchema,
  sharkTankEnrichmentStatusResponseSchema,
  sharkTankListResponseSchema,
  sharkTankScenarioResponseSchema,
  sharkTankStartupResponseSchema,
  sharkTankSummaryResponseSchema,
  signupRequestSchema,
  snapshotsResponseSchema,
  trackedPagesResponseSchema,
  unreadCountResponseSchema,
  usageResponseSchema,
} from '@rivalwatch/shared';
import type { z } from 'zod';
import { z as schema } from 'zod';

import { env } from '@/lib/env';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

/** Auth endpoints must be able to answer 401 without causing a navigation loop. */
function redirectOnUnauthorized(path: string) {
  if (path.startsWith('/auth/') || typeof window === 'undefined') return;
  const next = `${window.location.pathname}${window.location.search}`;
  const loginUrl = new URL('/login', window.location.origin);
  loginUrl.searchParams.set('next', next);
  window.location.assign(loginUrl.toString());
}

export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestInit = {},
  timeoutMs = 5_000,
): Promise<T> {
  const url = `${env.NEXT_PUBLIC_API_URL.replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal,
      cache: 'no-store',
      credentials: 'include',
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiClientError(
      timeout.aborted ? 'The API request timed out' : 'Unable to reach the API',
      0,
      timeout.aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
    );
  }

  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    if (response.status === 401) redirectOnUnauthorized(path);
    const parsed = apiErrorResponseSchema.safeParse(body);
    throw new ApiClientError(
      parsed.success ? parsed.data.error.message : `API request failed (${response.status})`,
      response.status,
      parsed.success ? parsed.data.error.code : 'HTTP_ERROR',
      parsed.success
        ? parsed.data.error.requestId
        : (response.headers.get('x-request-id') ?? undefined),
    );
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiClientError(
      'The API returned an invalid response',
      response.status,
      'INVALID_RESPONSE',
      response.headers.get('x-request-id') ?? undefined,
    );
  }
  return parsed.data;
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const patch = (body: unknown): RequestInit => ({
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const del = (): RequestInit => ({ method: 'DELETE' });
const query = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined) search.set(key, String(value));
  const value = search.toString();
  return value ? `?${value}` : '';
};

/** Endpoints that intentionally return 204 with no JSON body. */
export async function apiNoContent(path: string, options: RequestInit) {
  const url = `${env.NEXT_PUBLIC_API_URL.replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const response = await fetch(url, {
    ...options,
    headers,
    signal: AbortSignal.timeout(5_000),
    cache: 'no-store',
    credentials: 'include',
  });
  if (response.ok) return;
  if (response.status === 401) redirectOnUnauthorized(path);
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = apiErrorResponseSchema.safeParse(body);
  throw new ApiClientError(
    parsed.success ? parsed.data.error.message : `API request failed (${response.status})`,
    response.status,
    parsed.success ? parsed.data.error.code : 'HTTP_ERROR',
    parsed.success ? parsed.data.error.requestId : undefined,
  );
}

export const apiBaseUrl = env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
export const apiClient = {
  health: (signal?: AbortSignal) =>
    apiRequest('/health', healthResponseSchema, signal ? { signal } : {}),
  authMe: () => apiRequest('/auth/me', authMeResponseSchema).then((r) => r.data),
  signup: (input: z.input<typeof signupRequestSchema>) =>
    apiRequest('/auth/signup', authUserResponseSchema, json(signupRequestSchema.parse(input))).then(
      (r) => r.data,
    ),
  login: (input: z.input<typeof loginRequestSchema>) =>
    apiRequest('/auth/login', authUserResponseSchema, json(loginRequestSchema.parse(input))).then(
      (r) => r.data,
    ),
  logout: () => apiNoContent('/auth/logout', { method: 'POST' }),
  companies: () => apiRequest('/companies', companiesResponseSchema).then((r) => r.data),
  competitors: () =>
    apiRequest(
      '/competitors?limit=100',
      schema.object({ data: schema.array(competitorSchema) }),
    ).then((r) => r.data),
  pages: () =>
    apiRequest('/tracked-pages?limit=100', trackedPagesResponseSchema).then((r) => r.data),
  changes: () => apiRequest('/changes?limit=100', changesResponseSchema).then((r) => r.data),
  battlecards: () =>
    apiRequest('/battlecards?limit=100', battlecardsResponseSchema).then((r) => r.data),
  snapshots: (pageId: string) =>
    apiRequest(`/tracked-pages/${pageId}/snapshots?limit=100`, snapshotsResponseSchema).then(
      (r) => r.data,
    ),
  usage: () => apiRequest('/usage', usageResponseSchema).then((r) => r.data),
  run: (id: string) => apiRequest(`/agent-runs/${id}`, agentRunResponseSchema).then((r) => r.data),
  onboard: (websiteUrl: string) =>
    apiRequest(
      '/onboarding/start',
      agentRunResponseSchema,
      json(onboardingRequestSchema.parse({ websiteUrl, discoverOnly: true })),
    ).then((r) => r.data),
  confirm: (runId: string, websiteUrls: string[]) =>
    apiRequest(
      '/onboarding/confirm',
      agentRunResponseSchema,
      json(onboardingConfirmSchema.parse({ runId, websiteUrls })),
    ).then((r) => r.data),
  check: (pageId: string) =>
    apiRequest(
      '/changes/check-now',
      agentRunResponseSchema,
      json(checkNowRequestSchema.parse({ pageId })),
    ).then((r) => r.data),
  simulate: (pageId?: string) =>
    apiRequest(
      '/demo/simulate-change',
      agentRunResponseSchema,
      json(pageId ? { pageId } : {}),
    ).then((r) => r.data),
  seed: () =>
    apiRequest('/demo/seed-history', schema.object({ companyId: schema.uuid() }), json({})),
  alertRules: (companyId?: string) =>
    apiRequest(`/alert-rules${query({ companyId, limit: 100 })}`, alertRulesResponseSchema).then(
      (r) => r.data,
    ),
  createAlertRule: (input: z.input<typeof alertRuleCreateSchema>) =>
    apiRequest(
      '/alert-rules',
      schema.object({ data: alertRulesResponseSchema.shape.data.element }),
      json(alertRuleCreateSchema.parse(input)),
    ).then((r) => r.data),
  updateAlertRule: (id: string, input: AlertRuleUpdate) =>
    apiRequest(
      `/alert-rules/${id}`,
      schema.object({ data: alertRulesResponseSchema.shape.data.element }),
      patch(alertRuleUpdateSchema.parse(input)),
    ).then((r) => r.data),
  deleteAlertRule: (id: string) => apiNoContent(`/alert-rules/${id}`, del()),
  notifications: (companyId?: string, unreadOnly = false) =>
    apiRequest(
      `/notifications${query({ companyId, unreadOnly, limit: 100 })}`,
      notificationsResponseSchema,
    ).then((r) => r.data),
  unreadCount: (companyId?: string) =>
    apiRequest(
      `/notifications/unread-count${query({ companyId })}`,
      unreadCountResponseSchema,
    ).then((r) => r.data.count),
  markNotificationRead: (id: string) => apiNoContent(`/notifications/${id}/read`, json({})),
  markAllNotificationsRead: (companyId?: string) =>
    apiRequest(
      '/notifications/read-all',
      unreadCountResponseSchema,
      json({ ...(companyId ? { companyId } : {}) }),
    ).then((r) => r.data.count),
  schedules: (companyId?: string) =>
    apiRequest(`/schedules${query({ companyId, limit: 100 })}`, schedulesResponseSchema).then(
      (r) => r.data,
    ),
  upsertSchedule: (input: z.input<typeof scheduleUpsertSchema>) =>
    apiRequest(
      '/schedules',
      schema.object({ data: schedulesResponseSchema.shape.data.element }),
      json(scheduleUpsertSchema.parse(input)),
    ).then((r) => r.data),
  deleteSchedule: (id: string) => apiNoContent(`/schedules/${id}`, del()),
  insights: (companyId: string | undefined, days: number) =>
    apiRequest(`/insights${query({ companyId, days })}`, insightsResponseSchema).then(
      (r) => r.data,
    ),
  sharkTankSummary: () =>
    apiRequest('/shark-tank/summary', sharkTankSummaryResponseSchema).then((r) => r.data),
  sharkTankStartups: (input: SharkTankQuery) =>
    apiRequest(
      `/shark-tank/startups${query({
        season: input.season,
        industry: input.industry,
        ideaCategory: input.ideaCategory,
        fundedOnly: input.fundedOnly,
        search: input.search,
        limit: input.limit,
        offset: input.offset,
      })}`,
      sharkTankListResponseSchema,
    ),
  sharkTankStartup: (id: string) =>
    apiRequest(`/shark-tank/startups/${id}`, sharkTankStartupResponseSchema).then((r) => r.data),
  discoverSharkTankCompetitors: (id: string, force = false) =>
    apiRequest(
      `/shark-tank/startups/${id}/competitors`,
      sharkTankCompetitorsResponseSchema,
      json({ force }),
      180_000,
    ).then((r) => r.data),
  sharkTankCompetitorStatus: () =>
    apiRequest('/shark-tank/competitors/status', sharkTankCompetitorStatusResponseSchema).then(
      (r) => r.data,
    ),
  runSharkTankCompetitorBatch: (limit = 10, force = false) =>
    apiRequest(
      '/shark-tank/competitors/run',
      sharkTankCompetitorBatchResponseSchema,
      json({ limit, force }),
      600_000,
    ).then((r) => r.data),
  researchSharkTankScenario: (id: string, force = false) =>
    apiRequest(
      `/shark-tank/startups/${id}/scenario`,
      sharkTankScenarioResponseSchema,
      json({ force }),
      180_000,
    ).then((r) => r.data),
  sharkTankEnrichmentStatus: () =>
    apiRequest('/shark-tank/enrichment/status', sharkTankEnrichmentStatusResponseSchema).then(
      (r) => r.data,
    ),
  enrichSharkTankStartup: (id: string, force = false) =>
    apiRequest(
      `/shark-tank/startups/${id}/enrich`,
      sharkTankEnrichmentResponseSchema,
      json({ force }),
      180_000,
    ).then((r) => r.data),
  runSharkTankEnrichmentBatch: (limit = 10, force = false) =>
    apiRequest(
      '/shark-tank/enrichment/run',
      sharkTankEnrichmentBatchResponseSchema,
      json({ limit, force }),
      600_000,
    ).then((r) => r.data),
};

export async function streamChat(
  request: ChatRequest,
  onEvent: (event: ChatStreamEvent) => void,
  signal: AbortSignal,
) {
  const response = await fetch(`${apiBaseUrl}/chat`, {
    ...json(chatRequestSchema.parse(request)),
    headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(180_000)]),
    credentials: 'include',
  });
  if (!response.ok || !response.body) {
    if (response.status === 401) redirectOnUnauthorized('/chat');
    const body: unknown = await response.json().catch(() => null);
    const error = apiErrorResponseSchema.safeParse(body);
    throw new Error(
      error.success ? error.data.error.message : `Chat request failed (${response.status})`,
    );
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completed = false;
  try {
    while (true) {
      const chunk = await reader.read();
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      let boundary: number;
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = frame
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (!data) continue;
        const event = chatStreamEventSchema.parse(JSON.parse(data));
        if (event.type === 'error') throw new Error(event.message);
        onEvent(event);
        if (event.type === 'done') completed = true;
      }
      if (chunk.done) break;
    }
    if (!completed) throw new Error('The answer stream disconnected. Please try again.');
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
