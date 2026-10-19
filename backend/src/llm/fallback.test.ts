import { describe, expect, it, vi } from 'vitest';

import { type FallbackOptions, withProviderFallback } from './fallback.js';

function policy(): FallbackOptions {
  return {
    primary: 'mistral',
    attempts: 3,
    baseDelayMs: 100,
    sleep: vi.fn(async () => undefined),
    onRetry: vi.fn(),
    onFallback: vi.fn(),
  };
}

describe('LLM provider fallback', () => {
  it('retries the primary with exponential backoff before succeeding', async () => {
    const options = policy();
    const operation = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('limited'), { status: 429 }))
      .mockRejectedValueOnce(new Error('transient'))
      .mockResolvedValue('ok');
    await expect(withProviderFallback(operation, options)).resolves.toBe('ok');
    expect(options.sleep).toHaveBeenNthCalledWith(1, 100);
    expect(options.sleep).toHaveBeenNthCalledWith(2, 200);
    expect(options.onFallback).not.toHaveBeenCalled();
  });

  it('falls back only after primary retries are exhausted and logs the switch', async () => {
    const options = policy();
    const providers: string[] = [];
    const result = await withProviderFallback(async (provider) => {
      providers.push(provider);
      if (provider === 'mistral') throw new Error('provider unavailable');
      return 'secondary result';
    }, options);
    expect(result).toBe('secondary result');
    expect(providers).toEqual(['mistral', 'mistral', 'mistral', 'nvidia']);
    expect(options.onFallback).toHaveBeenCalledExactlyOnceWith('mistral', 'nvidia');
  });

  it('treats a returned 429 as failure and supports NVIDIA as the primary', async () => {
    const options = { ...policy(), primary: 'nvidia' as const, attempts: 1 };
    await expect(
      withProviderFallback(
        async (provider) => (provider === 'nvidia' ? { status: 429 } : { status: 200 }),
        options,
      ),
    ).resolves.toEqual({ status: 200 });
    expect(options.onFallback).toHaveBeenCalledWith('nvidia', 'mistral');
  });

  it('has a finite retry budget when both providers fail', async () => {
    const operation = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(withProviderFallback(operation, policy())).rejects.toThrow('offline');
    expect(operation).toHaveBeenCalledTimes(6);
  });
});
