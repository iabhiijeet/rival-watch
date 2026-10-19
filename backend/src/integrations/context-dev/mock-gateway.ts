import { randomUUID } from 'node:crypto';

import { demoCompetitors, fixtureBrand, fixturePage } from './fixtures.js';
import type { ContextGateway, GatewayResponse, MonitorInput, ScrapeOptions } from './types.js';

function mocked<T>(data: T): GatewayResponse<T> {
  return { data, creditsUsed: 0 };
}

export class MockContextGateway implements ContextGateway {
  private readonly overrides = new Map<string, string>();

  constructor(
    private readonly publicUrl: string,
    private readonly storedContent: (url: string) => Promise<string | null>,
  ) {}

  setPage(url: string, content: string) {
    this.overrides.set(url, content);
  }

  async searchWeb(_query: string) {
    return mocked(
      demoCompetitors.map((item) => ({
        title: item.name,
        url: item.websiteUrl,
        description: item.description,
      })),
    );
  }

  async scrapePage(url: string, options: ScrapeOptions) {
    const markdown = this.overrides.get(url) ?? (await this.storedContent(url)) ?? fixturePage(url);
    return mocked({
      url,
      markdown,
      extractedJson: options.jsonSchema
        ? {
            title: markdown.split('\n')[0]?.replace(/^# /, '') ?? '',
            summary: markdown.slice(0, 500),
          }
        : null,
      screenshotUrl:
        (options.screenshot ?? true)
          ? `${this.publicUrl.replace(/\/$/, '')}/screenshots/demo-pricing.svg`
          : null,
      warnings: [],
    });
  }

  async mapSite(url: string) {
    return mocked(
      ['pricing', 'changelog', 'careers', 'about'].map((path) => new URL(`/${path}`, url).href),
    );
  }

  async getBrand(url: string) {
    const match = demoCompetitors.find(
      (item) => new URL(item.websiteUrl).hostname === new URL(url).hostname,
    );
    return mocked({
      name: match?.name ?? new URL(url).hostname,
      description: match?.description ?? 'Competitive intelligence for software and revenue teams.',
      brand: fixtureBrand(url, this.publicUrl),
    });
  }

  async createMonitor(_input: MonitorInput) {
    return mocked({ id: `mock_monitor_${randomUUID()}`, secret: null });
  }
  async deleteMonitor(_id: string) {
    return mocked(null);
  }
  async setMonitorActive(_id: string, _active: boolean) {
    return mocked(null);
  }

  async answerQuestion(_question: string) {
    return mocked({
      answer:
        'Demo research: the competitors emphasize affordable entry plans, team collaboration, and timely market alerts. This is fixture evidence, not a live market claim.',
      sources: demoCompetitors.map((item) => `${item.websiteUrl}/pricing`),
    });
  }
}
