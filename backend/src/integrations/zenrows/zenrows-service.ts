import { httpUrlSchema } from '../../shared/index.js';

export type ZenRowsPage = {
  url: string;
  title: string | null;
  text: string;
};
export type ZenRowsSearchResult = {
  title: string;
  url: string;
  description: string;
};

type ZenRowsOptions = {
  jsRender?: boolean;
  timeoutMs?: number;
};

const MAX_HTML_CHARS = 2_000_000;
const MAX_TEXT_CHARS = 8_000;
const PRIVATE_HOST =
  /^(localhost|127\.|0\.|10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/i;

function publicHttpUrl(value: string) {
  const parsed = httpUrlSchema.safeParse(value);
  if (!parsed.success) return null;
  const url = new URL(parsed.data);
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    PRIVATE_HOST.test(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  )
    return null;
  return url.toString();
}

function decodeEntities(value: string, depth = 0): string {
  const decoded = value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'");
  return depth < 2 && decoded !== value ? decodeEntities(decoded, depth + 1) : decoded;
}

function stripTags(html: string) {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).trim();
}

function extractTitle(html: string) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match?.[1] ? stripTags(match[1]) : '';
  return title ? title.slice(0, 200) : null;
}

function extractText(html: string) {
  const readable = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return stripTags(readable).slice(0, MAX_TEXT_CHARS);
}

function normalizeResultUrl(href: string) {
  let value = decodeEntities(href).trim();
  if (value.startsWith('//')) value = `https:${value}`;
  try {
    const parsed = new URL(value, 'https://duckduckgo.com');
    const redirect = parsed.searchParams.get('uddg');
    if (redirect) value = redirect;
    const bingRedirect = parsed.searchParams.get('u');
    if (bingRedirect?.startsWith('a1')) {
      try {
        value = Buffer.from(bingRedirect.slice(2), 'base64url').toString('utf8');
      } catch {
        // Keep the original redirect URL if decoding fails.
      }
    }
    return publicHttpUrl(value);
  } catch {
    return null;
  }
}

function parseDuckDuckGoLite(html: string): ZenRowsSearchResult[] {
  const results: ZenRowsSearchResult[] = [];
  for (const match of html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)) {
    const tag = match[0];
    if (!/class=["'][^"']*result-link[^"']*["']/i.test(tag)) continue;
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const url = normalizeResultUrl(href);
    if (!url) continue;
    const title = stripTags(tag.replace(/^<a\b[^>]*>/i, '').replace(/<\/a>$/i, ''));
    if (!title) continue;
    const following = html.slice(match.index, match.index + 1200);
    const snippet = following.match(
      /class=["'][^"']*result-snippet[^"']*["'][^>]*>([\s\S]*?)<\/td>/i,
    );
    results.push({
      title: title.slice(0, 200),
      url,
      description: snippet?.[1] ? stripTags(snippet[1]).slice(0, 600) : '',
    });
    if (results.length >= 10) break;
  }
  return results;
}

function parseBing(html: string): ZenRowsSearchResult[] {
  const results: ZenRowsSearchResult[] = [];
  for (const match of html.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/gi)) {
    const block = match[0];
    if (!/class=["'][^"']*b_algo[^"']*["']/i.test(block)) continue;
    const anchor = block.match(/<h2\b[^>]*>[\s\S]*?<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    const href = anchor?.[1]?.match(/href=["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const url = normalizeResultUrl(href);
    if (!url) continue;
    const title = anchor?.[2] ? stripTags(anchor[2]) : '';
    if (!title) continue;
    const snippet = block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    results.push({
      title: title.slice(0, 200),
      url,
      description: snippet?.[1] ? stripTags(snippet[1]).slice(0, 600) : '',
    });
    if (results.length >= 10) break;
  }
  return results;
}

/** Fetches public pages and search results through ZenRows for agent research. */
export class ZenRowsService {
  constructor(
    private readonly apiKey: string | undefined,
    private readonly options: ZenRowsOptions = {},
  ) {}

  get enabled() {
    return Boolean(this.apiKey);
  }

  private async fetchHtml(rawUrl: string): Promise<{ url: string; html: string } | null> {
    if (!this.apiKey) return null;
    const url = publicHttpUrl(rawUrl);
    if (!url) return null;

    const endpoint = new URL('https://api.zenrows.com/v1/');
    endpoint.searchParams.set('apikey', this.apiKey);
    endpoint.searchParams.set('url', url);
    endpoint.searchParams.set('js_render', this.options.jsRender ? 'true' : 'false');

    try {
      const response = await fetch(endpoint, {
        headers: { Accept: 'text/html,application/xhtml+xml' },
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 20_000),
      });
      if (!response.ok) return null;
      return { url, html: (await response.text()).slice(0, MAX_HTML_CHARS) };
    } catch {
      return null;
    }
  }

  async fetchPage(rawUrl: string): Promise<ZenRowsPage | null> {
    const fetched = await this.fetchHtml(rawUrl);
    if (!fetched) return null;
    return {
      url: fetched.url,
      title: extractTitle(fetched.html),
      text: extractText(fetched.html),
    };
  }

  async searchWeb(query: string): Promise<ZenRowsSearchResult[]> {
    const encoded = encodeURIComponent(query);
    const engines = [
      {
        name: 'duckduckgo' as const,
        url: `https://lite.duckduckgo.com/lite/?q=${encoded}`,
        marker: /result-link/i,
      },
      {
        name: 'bing' as const,
        url: `https://www.bing.com/search?q=${encoded}`,
        marker: /b_algo/i,
      },
    ];

    for (const engine of engines) {
      const fetched = await this.fetchHtml(engine.url);
      if (!fetched || !engine.marker.test(fetched.html)) continue;
      const results =
        engine.name === 'duckduckgo' ? parseDuckDuckGoLite(fetched.html) : parseBing(fetched.html);
      if (results.length > 0) return results;
    }
    return [];
  }

  async mapSite(rawUrl: string): Promise<string[]> {
    const fetched = await this.fetchHtml(rawUrl);
    if (!fetched) return [];
    const base = new URL(fetched.url);
    const links = new Set<string>();
    for (const match of fetched.html.matchAll(/href=["']([^"']+)["']/gi)) {
      try {
        const link = new URL(decodeEntities(match[1] ?? ''), base);
        if (link.origin !== base.origin) continue;
        link.hash = '';
        const value = link.toString();
        if (publicHttpUrl(value)) links.add(value);
      } catch {
        // Ignore malformed links.
      }
    }
    return [...links].slice(0, 100);
  }
}
