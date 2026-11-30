import { describe, expect, it, vi } from 'vitest';

import type { LlmService } from '../../llm/llm-service.js';
import type { AgentEventBus } from '../../services/event-bus.js';
import type { ContextGateway } from '../context-dev/types.js';
import { ZenRowsGateway } from './zenrows-gateway.js';
import type { ZenRowsService } from './zenrows-service.js';

function createGateway(options: {
  search?: Array<{ title: string; url: string; description: string }>;
  structured?: unknown;
  monitorGateway?: ContextGateway;
}) {
  const zenrows = {
    searchWeb: vi.fn(async () => options.search ?? []),
    fetchPage: vi.fn(async () => ({
      url: 'https://acme.example/',
      title: 'Acme',
      text: 'Acme makes widgets.',
    })),
    mapSite: vi.fn(async () => []),
    enabled: true,
  } as unknown as ZenRowsService;
  const llm = {
    structured: vi.fn(async () => options.structured),
  } as unknown as LlmService;
  const events = { publish: vi.fn(async () => undefined) } as unknown as AgentEventBus;
  const gateway = new ZenRowsGateway(
    zenrows,
    llm,
    events,
    { MOCK_LLM: false },
    options.monitorGateway,
  );
  return { gateway, zenrows, llm, events };
}

describe('ZenRows gateway', () => {
  it('returns ZenRows search results', async () => {
    const { gateway } = createGateway({
      search: [{ title: 'Acme', url: 'https://acme.example/', description: 'Official site' }],
    });

    const result = await gateway.searchWeb('acme');

    expect(result.data).toEqual([
      { title: 'Acme', url: 'https://acme.example/', description: 'Official site' },
    ]);
  });

  it('synthesizes answers and keeps only evidence-backed sources', async () => {
    const { gateway } = createGateway({
      search: [{ title: 'Acme', url: 'https://acme.example/', description: 'Official site' }],
      structured: {
        answer: 'Acme makes widgets.',
        sources: ['https://acme.example/about', 'https://invented.example/claim'],
      },
    });

    const result = await gateway.answerQuestion('What does Acme make?');

    expect(result.data).toEqual({
      answer: 'Acme makes widgets.',
      sources: ['https://acme.example/about'],
    });
  });

  it('returns an empty answer when synthesis fails', async () => {
    const { gateway, llm } = createGateway({});
    vi.mocked(llm.structured).mockRejectedValueOnce(new Error('no credits'));

    const result = await gateway.answerQuestion('What does Acme make?');

    expect(result.data).toEqual({ answer: '', sources: [] });
  });

  it('delegates monitor operations to the Context.dev gateway', async () => {
    const monitor = {
      createMonitor: vi.fn(async () => ({ data: { id: 'm1', secret: null }, creditsUsed: null })),
    } as unknown as ContextGateway;
    const { gateway } = createGateway({ monitorGateway: monitor });

    const result = await gateway.createMonitor({
      name: 'watch',
      url: 'https://acme.example/',
      webhookUrl: 'https://hooks.example/webhook',
    });

    expect(result.data).toEqual({ id: 'm1', secret: null });
    expect(monitor.createMonitor).toHaveBeenCalled();
  });
});
