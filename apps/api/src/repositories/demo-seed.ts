import { createHash, randomUUID } from 'node:crypto';

import type { PrismaClient } from '../generated/prisma/client.js';
import {
  demoCompetitors,
  fixtureBrand,
  fixturePage,
} from '../integrations/context-dev/fixtures.js';

export const demoCompanyUrl = 'https://rivalwatch.example';

export async function seedDemo(db: PrismaClient, publicUrl = 'http://localhost:4000') {
  const existing = await db.company.findUnique({ where: { websiteUrl: demoCompanyUrl } });
  if (existing) return existing.id;
  return db.$transaction(
    async (tx) => {
      const company = await tx.company.create({
        data: {
          name: 'RivalWatch Demo',
          websiteUrl: demoCompanyUrl,
          description: 'Competitive intelligence for software teams.',
          brand: { title: 'RivalWatch Demo', domain: 'rivalwatch.example' },
        },
      });
      for (const candidate of demoCompetitors) {
        const competitor = await tx.competitor.create({
          data: {
            ...candidate,
            companyId: company.id,
            brand: fixtureBrand(candidate.websiteUrl, publicUrl),
          },
        });
        for (const kind of ['pricing', 'changelog', 'careers'] as const) {
          const pageId = randomUUID();
          const url = `${candidate.websiteUrl}/${kind}`;
          await tx.trackedPage.create({
            data: {
              id: pageId,
              competitorId: competitor.id,
              url,
              kind,
              monitorId: `mock_monitor_${pageId}`,
            },
          });
          let previousId: string | null = null;
          for (let day = 3; day >= 0; day -= 1) {
            const createdAt = new Date(Date.now() - day * 86_400_000);
            const content = fixturePage(url, 45 + (3 - day) * 2);
            const snapshot = await tx.snapshot.create({
              data: {
                pageId,
                competitorId: competitor.id,
                sourceUrl: url,
                content,
                contentHash: createHash('sha256').update(content).digest('hex'),
                extractedJson: { title: candidate.name, demo: true },
                screenshotUrl: `${publicUrl.replace(/\/$/, '')}/screenshots/demo-pricing.svg`,
                createdAt,
              },
            });
            if (previousId && kind === 'pricing') {
              const run = await tx.agentRun.create({
                data: {
                  kind: 'analysis',
                  status: 'completed',
                  companyId: company.id,
                  pageId,
                  input: { kind: 'analysis', pageId },
                  result: { seeded: true },
                  createdAt,
                  startedAt: createdAt,
                  completedAt: createdAt,
                },
              });
              await tx.change.create({
                data: {
                  competitorId: competitor.id,
                  pageId,
                  agentRunId: run.id,
                  previousSnapshotId: previousId,
                  currentSnapshotId: snapshot.id,
                  summary: `${candidate.name}: Pro pricing updated`,
                  diff: `-Pro: $${43 + (3 - day) * 2}/month\n+Pro: $${45 + (3 - day) * 2}/month`,
                  classification: 'significant',
                  reasoning: 'Demo history: a published plan price changed.',
                  impact: 'Demo hypothesis: the price change may affect buyer comparisons.',
                  recommendation: 'Review positioning and refresh the sales comparison.',
                  detectedAt: createdAt,
                },
              });
            }
            previousId = snapshot.id;
          }
        }
        await tx.battlecard.create({
          data: {
            competitorId: competitor.id,
            content: {
              whatThisMeans:
                'Demo hypothesis: monitor pricing and team features when comparing offers.',
              recommendation: 'Validate customer priorities before changing our offer.',
              sources: [`${candidate.websiteUrl}/pricing`],
              demo: true,
            },
          },
        });
      }
      return company.id;
    },
    { timeout: 30_000 },
  );
}
