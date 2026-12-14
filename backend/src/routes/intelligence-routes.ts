import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { Runtime } from '../config/runtime.js';
import { createAlertsController } from '../controllers/alerts-controller.js';
import { createCompetitorController } from '../controllers/competitor-controller.js';
import { createInsightsController } from '../controllers/insights-controller.js';
import { createIntelligenceController } from '../controllers/intelligence-controller.js';
import { createSchedulesController } from '../controllers/schedules-controller.js';
import { createSharkTankController } from '../controllers/shark-tank-controller.js';
import { createTrackedPageController } from '../controllers/tracked-page-controller.js';
import { requireAuth } from '../middleware/auth.js';

export function createIntelligenceRouter(runtime: Runtime, demoEnabled: boolean) {
  const router = Router();
  const competitors = createCompetitorController(runtime.intelligence);
  const pages = createTrackedPageController(runtime.intelligence);
  const intelligence = createIntelligenceController(runtime, demoEnabled);
  const alerts = createAlertsController(runtime);
  const schedules = createSchedulesController(runtime);
  const insights = createInsightsController(runtime);
  const sharkTank = createSharkTankController(runtime);
  const protect = (handlers: RequestHandler[]) => [requireAuth(), ...handlers];

  // Public: visitors can browse the sourced startup dataset and detail pages.
  router.get('/shark-tank/summary', ...sharkTank.summary);
  router.get('/shark-tank/startups', ...sharkTank.list);
  router.get('/shark-tank/startups/:id', ...sharkTank.get);

  // Everything below requires an authenticated RivalWatch account.
  router.get('/companies', ...protect(competitors.companies));
  router.post('/onboarding/start', ...protect(intelligence.onboarding));
  router.post('/onboarding/confirm', ...protect(intelligence.confirmOnboarding));
  router.get('/competitors', ...protect(competitors.list));
  router.post('/competitors', ...protect(competitors.create));
  router.get('/competitors/:id', ...protect(competitors.get));
  router.patch('/competitors/:id', ...protect(competitors.update));
  router.delete('/competitors/:id', ...protect(competitors.delete));
  router.get('/tracked-pages', ...protect(pages.list));
  router.post('/tracked-pages', ...protect(pages.create));
  router.get('/tracked-pages/:id', ...protect(pages.get));
  router.patch('/tracked-pages/:id', ...protect(pages.update));
  router.delete('/tracked-pages/:id', ...protect(pages.delete));
  router.get('/tracked-pages/:id/snapshots', ...protect(pages.snapshots));
  router.post('/changes/check-now', ...protect(intelligence.checkNow));
  router.get('/changes', ...protect(intelligence.changes));
  router.get('/battlecards', ...protect(intelligence.battlecards));
  router.post('/chat', ...protect(intelligence.chat));
  router.get('/usage', ...protect(intelligence.usage));
  router.get('/agent-runs/:id', ...protect(intelligence.run));
  router.get('/events', ...protect(intelligence.events));
  router.get('/alert-rules', ...protect(alerts.listRules));
  router.post('/alert-rules', ...protect(alerts.createRule));
  router.patch('/alert-rules/:id', ...protect(alerts.updateRule));
  router.delete('/alert-rules/:id', ...protect(alerts.deleteRule));
  router.get('/notifications', ...protect(alerts.notifications));
  router.get('/notifications/unread-count', ...protect(alerts.unread));
  router.post('/notifications/read-all', ...protect(alerts.markAllRead));
  router.post('/notifications/:id/read', ...protect(alerts.markRead));
  router.get('/schedules', ...protect(schedules.list));
  router.post('/schedules', ...protect(schedules.upsert));
  router.delete('/schedules/:id', ...protect(schedules.remove));
  router.get('/insights', ...protect(insights.get));
  router.post('/shark-tank/startups/:id/competitors', ...protect(sharkTank.discoverCompetitors));
  router.post('/shark-tank/startups/:id/scenario', ...protect(sharkTank.researchScenario));
  router.get('/shark-tank/startups/:id/enrichment', ...protect(sharkTank.getEnrichment));
  router.post('/shark-tank/startups/:id/enrich', ...protect(sharkTank.enrich));
  router.get('/shark-tank/enrichment/status', ...protect(sharkTank.enrichmentStatus));
  router.post('/shark-tank/enrichment/run', ...protect(sharkTank.enrichBatch));
  router.get('/shark-tank/competitors/status', ...protect(sharkTank.competitorStatus));
  router.post('/shark-tank/competitors/run', ...protect(sharkTank.competitorBatch));
  router.post('/demo/simulate-change', ...protect(intelligence.demo));
  router.post('/demo/seed-history', ...protect(intelligence.seedDemo));
  return router;
}
