import { Router } from 'express';

import type { Runtime } from '../config/runtime.js';
import { createCompetitorController } from '../controllers/competitor-controller.js';
import { createIntelligenceController } from '../controllers/intelligence-controller.js';
import { createTrackedPageController } from '../controllers/tracked-page-controller.js';

export function createIntelligenceRouter(runtime: Runtime, demoEnabled: boolean) {
  const router = Router();
  const competitors = createCompetitorController(runtime.intelligence);
  const pages = createTrackedPageController(runtime.intelligence);
  const intelligence = createIntelligenceController(runtime, demoEnabled);
  router.get('/companies', ...competitors.companies);
  router.post('/onboarding/start', ...intelligence.onboarding);
  router.post('/onboarding/confirm', ...intelligence.confirmOnboarding);
  router.get('/competitors', ...competitors.list);
  router.post('/competitors', ...competitors.create);
  router.get('/competitors/:id', ...competitors.get);
  router.patch('/competitors/:id', ...competitors.update);
  router.delete('/competitors/:id', ...competitors.delete);
  router.get('/tracked-pages', ...pages.list);
  router.post('/tracked-pages', ...pages.create);
  router.get('/tracked-pages/:id', ...pages.get);
  router.patch('/tracked-pages/:id', ...pages.update);
  router.delete('/tracked-pages/:id', ...pages.delete);
  router.get('/tracked-pages/:id/snapshots', ...pages.snapshots);
  router.post('/changes/check-now', ...intelligence.checkNow);
  router.get('/changes', ...intelligence.changes);
  router.get('/battlecards', ...intelligence.battlecards);
  router.post('/chat', ...intelligence.chat);
  router.get('/usage', ...intelligence.usage);
  router.get('/agent-runs/:id', ...intelligence.run);
  router.get('/events', ...intelligence.events);
  router.post('/demo/simulate-change', ...intelligence.demo);
  router.post('/demo/seed-history', ...intelligence.seedDemo);
  return router;
}
