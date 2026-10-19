import {
  agentRunResponseSchema,
  apiErrorResponseSchema,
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
  onboardingConfirmSchema,
  onboardingRequestSchema,
  snapshotsResponseSchema,
  trackedPagesResponseSchema,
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

export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestInit = {},
): Promise<T> {
  const url = `${env.NEXT_PUBLIC_API_URL.replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const timeout = AbortSignal.timeout(5_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers, signal, cache: 'no-store' });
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
export const apiBaseUrl = env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
export const apiClient = {
  health: (signal?: AbortSignal) =>
    apiRequest('/health', healthResponseSchema, signal ? { signal } : {}),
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
  });
  if (!response.ok || !response.body) {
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
