import { afterEach, describe, expect, it, vi } from 'vitest';

import { ZenRowsService } from './zenrows-service.js';

describe('ZenRows service', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fetches a public page and extracts readable text', async () => {
    const fetchMock = vi.fn(
      async (_input: string | URL | Request) =>
        new Response(
          '<html><head><title>Acme</title></head><body><script>alert(1)</script><h1>Hello &amp; welcome</h1></body></html>',
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZenRowsService('test-key');

    const page = await service.fetchPage('https://acme.example/');

    expect(page).toMatchObject({ url: 'https://acme.example/', title: 'Acme' });
    expect(page?.text).toContain('Hello & welcome');
    const endpoint = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(`${endpoint.origin}${endpoint.pathname}`).toBe('https://api.zenrows.com/v1/');
    expect(endpoint.searchParams.get('url')).toBe('https://acme.example/');
    expect(endpoint.searchParams.get('js_render')).toBe('false');
  });

  it('does nothing when no key is configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZenRowsService(undefined);

    expect(service.enabled).toBe(false);
    expect(await service.fetchPage('https://acme.example/')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses private hosts and treats failed responses as unavailable', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZenRowsService('test-key');

    expect(await service.fetchPage('http://127.0.0.1:4000/secret')).toBeNull();
    expect(await service.fetchPage('https://acme.example/')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('parses DuckDuckGo Lite search results', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          `<a rel="nofollow" href="//duckduckgo.com/l/?uddg=${encodeURIComponent('https://acme.example/team')}&amp;rut=abc" class="result-link">AcmeTeam</a><td class="result-snippet">Founded by Ada.</td>`,
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZenRowsService('test-key');

    const results = await service.searchWeb('acme founders');

    expect(results).toEqual([
      {
        title: 'AcmeTeam',
        url: 'https://acme.example/team',
        description: 'Founded by Ada.',
      },
    ]);
  });

  it('falls back to Bing when DuckDuckGo has no results', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const target = new URL(String(input)).searchParams.get('url') ?? '';
      const html = target.includes('duckduckgo')
        ? '<html><body>no results</body></html>'
        : '<li class="b_algo"><h2><a href="https://acme.example/about">Acme About</a></h2><p>Official site.</p></li>';
      return new Response(html, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZenRowsService('test-key');

    const results = await service.searchWeb('acme official');

    expect(results).toEqual([
      { title: 'Acme About', url: 'https://acme.example/about', description: 'Official site.' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('extracts same-origin links when mapping a site', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          '<html><body><a href="/about">About</a><a href="https://other.example/x">Other</a></body></html>',
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZenRowsService('test-key');

    expect(await service.mapSite('https://acme.example/')).toEqual(['https://acme.example/about']);
  });
});
