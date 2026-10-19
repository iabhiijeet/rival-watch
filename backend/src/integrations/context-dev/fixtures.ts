export const demoCompetitors = [
  {
    name: 'Orbitly',
    websiteUrl: 'https://orbitly.example',
    description: 'Product analytics and competitive monitoring for growing teams.',
  },
  {
    name: 'BeaconOps',
    websiteUrl: 'https://beaconops.example',
    description: 'Market intelligence and change alerts for revenue teams.',
  },
  {
    name: 'SignalStack',
    websiteUrl: 'https://signalstack.example',
    description: 'Competitor research and sales enablement for software companies.',
  },
  {
    name: 'MarketLens',
    websiteUrl: 'https://marketlens.example',
    description: 'Market research and competitor tracking for product teams.',
  },
];

export function fixtureBrand(url: string, publicUrl: string) {
  const index = demoCompetitors.findIndex(
    (item) => new URL(item.websiteUrl).hostname === new URL(url).hostname,
  );
  return {
    title: demoCompetitors[index]?.name ?? 'RivalWatch Demo',
    domain: new URL(url).hostname,
    colors: [
      { hex: ['#4f46e5', '#0f766e', '#9333ea', '#c2410c'][Math.max(0, index)] ?? '#4f46e5' },
    ],
    logos: [{ url: `${publicUrl.replace(/\/$/, '')}/screenshots/demo-logo.svg` }],
  };
}

export function fixturePage(url: string, price = 49) {
  const page = new URL(url);
  const name =
    demoCompetitors.find((item) => new URL(item.websiteUrl).hostname === page.hostname)?.name ??
    page.hostname.split('.')[0] ??
    'Example';
  if (/pricing/.test(page.pathname))
    return `# ${name} pricing\nStarter: $19/month\nPro: $${price}/month\nPro includes 10 monitored competitors and daily alerts.\nAnnual billing saves 20%.`;
  if (/careers/.test(page.pathname))
    return `# Careers at ${name}\nWe are hiring a Product Designer and a Customer Success Manager.\nRemote-friendly roles. Apply on our website.`;
  return `# ${name} changelog\n## Product update\nImproved dashboard navigation and faster CSV exports.\nAll existing integrations remain supported.`;
}
