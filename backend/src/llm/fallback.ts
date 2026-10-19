import { setTimeout as sleep } from 'node:timers/promises';

import type { LlmProvider } from '@rivalwatch/shared';

export function errorStatus(value: unknown): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  if ('status' in value && typeof value.status === 'number') return value.status;
  if ('statusCode' in value && typeof value.statusCode === 'number') return value.statusCode;
  if ('response' in value && value.response !== value) return errorStatus(value.response);
  return undefined;
}

export type RetryInfo = {
  provider: LlmProvider;
  attempt: number;
  delayMs: number;
  status?: number;
};
export type FallbackOptions = {
  primary: LlmProvider;
  attempts: number;
  baseDelayMs: number;
  sleep?: (milliseconds: number) => Promise<unknown>;
  onRetry: (info: RetryInfo) => Promise<void> | void;
  onFallback: (from: LlmProvider, to: LlmProvider) => Promise<void> | void;
};

export async function withProviderFallback<T>(
  operation: (provider: LlmProvider) => Promise<T>,
  options: FallbackOptions,
): Promise<T> {
  if (
    !Number.isInteger(options.attempts) ||
    options.attempts < 1 ||
    options.attempts > 5 ||
    options.baseDelayMs < 0
  ) {
    throw new Error('Invalid LLM retry policy');
  }
  const secondary = options.primary === 'mistral' ? 'nvidia' : 'mistral';
  let lastError: unknown;
  for (const provider of [options.primary, secondary] as const) {
    if (provider === secondary) await options.onFallback(options.primary, secondary);
    for (let attempt = 1; attempt <= options.attempts; attempt += 1) {
      try {
        const result = await operation(provider);
        if (errorStatus(result) === 429)
          throw Object.assign(new Error('Provider rate limited'), { status: 429 });
        return result;
      } catch (error) {
        lastError = error;
        if (attempt < options.attempts) {
          const delayMs = Math.min(options.baseDelayMs * 2 ** (attempt - 1), 30_000);
          const status = errorStatus(error);
          await options.onRetry({
            provider,
            attempt,
            delayMs,
            ...(status === undefined ? {} : { status }),
          });
          await (options.sleep ?? sleep)(delayMs);
        }
      }
    }
  }
  throw lastError;
}
