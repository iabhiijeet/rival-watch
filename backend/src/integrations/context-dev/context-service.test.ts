import { describe, expect, it, vi } from 'vitest';

import { parseEnv } from '../../config/env.js';
import type { JsonValue } from '../../shared/index.js';
import { ContextService } from './context-service.js';
import { MockContextGateway } from './mock-gateway.js';

function setup() {
  const cache = new Map<string, JsonValue>();
  const usage = { append: vi.fn(async () => undefined) };
  const gateway = new MockContextGateway('http://localhost:4000', async () => null);
  const scrape = vi.spyOn(gateway, 'scrapePage');
  const service = new ContextService(
    parseEnv({}),
    gateway,
    {
      usage,
      cache: {
        get: async (key) => cache.get(key) ?? null,
        put: async (key, value) => {
          cache.set(key, value);
        },
      },
    },
    { save: async () => 'http://localhost:4000/screenshots/test.png' },
    { publish: async () => undefined },
  );
  return { service, usage, scrape, gateway };
}

describe('Context.dev service', () => {
  it('uses a persistent scrape cache and bypasses it for manual checks', async () => {
    const { service, scrape, usage } = setup();
    const url = 'https://orbitly.example/pricing';
    await service.scrapePage(url);
    await service.scrapePage(url);
    expect(scrape).toHaveBeenCalledTimes(1);
    expect(usage.append).toHaveBeenLastCalledWith(
      expect.objectContaining({ cached: true, creditsUsed: 0 }),
    );
    await service.scrapePage(url, { forceFresh: true });
    expect(scrape).toHaveBeenCalledTimes(2);
  });

  it('includes output options in its cache key', async () => {
    const { service, scrape } = setup();
    await service.scrapePage('https://orbitly.example/pricing', { screenshot: false });
    await service.scrapePage('https://orbitly.example/pricing', { screenshot: true });
    expect(scrape).toHaveBeenCalledTimes(2);
  });

  it('tracks reported credits and marks failed-call credit amounts as unknown', async () => {
    const { service, scrape, usage } = setup();
    const data = await new MockContextGateway('http://localhost:4000', async () => null).scrapePage(
      'https://orbitly.example/pricing',
      {},
    );
    scrape.mockResolvedValueOnce({ ...data, creditsUsed: 7 });
    await service.scrapePage('https://orbitly.example/pricing');
    expect(usage.append).toHaveBeenCalledWith(
      expect.objectContaining({ creditsUsed: 7, success: true }),
    );
    scrape.mockRejectedValueOnce(new Error('provider failure'));
    await expect(
      service.scrapePage('https://orbitly.example/pricing', { forceFresh: true }),
    ).rejects.toThrow('Context.dev scrapePage failed');
    expect(usage.append).toHaveBeenLastCalledWith(
      expect.objectContaining({ creditsUsed: null, success: false }),
    );
  });
});
