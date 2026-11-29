import { createHash, randomUUID } from 'node:crypto';

import { type PrismaClient } from '../generated/prisma/client.js';
import {
  demoCompetitors,
  fixtureBrand,
  fixturePage,
} from '../integrations/context-dev/fixtures.js';

export const demoCompanyUrl = 'https://rivalwatch.example';

const pageKinds = ['pricing', 'changelog', 'careers'] as const;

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
      await tx.alertRule.create({
        data: {
          companyId: company.id,
          name: 'Significant changes',
          classification: 'significant',
        },
      });

      // Batch by entity type: a remote PostgreSQL connection makes each round trip
      // expensive, and the old per-row seed exceeded Prisma's interactive transaction timeout.
      const competitorRows = demoCompetitors.map((candidate) => ({
        id: randomUUID(),
        ...candidate,
        companyId: company.id,
        brand: fixtureBrand(candidate.websiteUrl, publicUrl),
      }));
      await tx.competitor.createMany({ data: competitorRows });
      const competitorNames = new Map(competitorRows.map((row) => [row.id, row.name]));

      const pageRows = competitorRows.flatMap((competitor) =>
        pageKinds.map((kind) => {
          const id = randomUUID();
          return {
            id,
            competitorId: competitor.id,
            url: `${competitor.websiteUrl}/${kind}`,
            kind,
            monitorId: `mock_monitor_${id}`,
          };
        }),
      );
      await tx.trackedPage.createMany({ data: pageRows });

      await tx.checkSchedule.createMany({
        data: pageRows.map((page) => ({
          pageId: page.id,
          intervalMinutes: 1440,
          nextRunAt: new Date(Date.now() + 86_400_000),
        })),
      });

      const screenshotUrl = `${publicUrl.replace(/\/$/, '')}/screenshots/demo-pricing.svg`;
      const snapshotRows = [];
      const agentRunRows = [];
      const changeRows = [];

      for (const page of pageRows) {
        let previousSnapshotId: string | null = null;
        for (let day = 3; day >= 0; day -= 1) {
          const createdAt = new Date(Date.now() - day * 86_400_000);
          const amount = 45 + (3 - day) * 2;
          const content = fixturePage(page.url, amount);
          const snapshotId = randomUUID();
          snapshotRows.push({
            id: snapshotId,
            pageId: page.id,
            competitorId: page.competitorId,
            sourceUrl: page.url,
            content,
            contentHash: createHash('sha256').update(content).digest('hex'),
            extractedJson: {
              title: competitorNames.get(page.competitorId) ?? 'Example',
              demo: true,
            },
            screenshotUrl,
            createdAt,
          });

          if (previousSnapshotId && page.kind === 'pricing') {
            const runId = randomUUID();
            agentRunRows.push({
              id: runId,
              kind: 'analysis',
              status: 'completed',
              companyId: company.id,
              pageId: page.id,
              input: { kind: 'analysis', pageId: page.id },
              result: { seeded: true },
              createdAt,
              startedAt: createdAt,
              completedAt: createdAt,
            });
            changeRows.push({
              competitorId: page.competitorId,
              pageId: page.id,
              agentRunId: runId,
              previousSnapshotId,
              currentSnapshotId: snapshotId,
              summary: `${competitorNames.get(page.competitorId) ?? 'Competitor'}: Pro pricing updated`,
              diff: `-Pro: $${amount - 2}/month\n+Pro: $${amount}/month`,
              classification: 'significant',
              reasoning: 'Demo history: a published plan price changed.',
              impact: 'Demo hypothesis: the price change may affect buyer comparisons.',
              recommendation: 'Review positioning and refresh the sales comparison.',
              detectedAt: createdAt,
            });
          }
          previousSnapshotId = snapshotId;
        }
      }

      await tx.snapshot.createMany({ data: snapshotRows });
      await tx.agentRun.createMany({ data: agentRunRows });
      await tx.change.createMany({ data: changeRows });
      await tx.battlecard.createMany({
        data: competitorRows.map((competitor) => ({
          competitorId: competitor.id,
          content: {
            whatThisMeans:
              'Demo hypothesis: monitor pricing and team features when comparing offers.',
            recommendation: 'Validate customer priorities before changing our offer.',
            sources: [`${competitor.websiteUrl}/pricing`],
            demo: true,
          },
        })),
      });

      return company.id;
    },
    { timeout: 60_000 },
  );
}
