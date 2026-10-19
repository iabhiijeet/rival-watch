import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const base = process.env.WEB_URL ?? 'http://localhost:3000';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
try {
  await page.goto(`${base}/onboarding`);
  await page.getByLabel('Company website URL').fill(`https://smoke-${Date.now()}.example`);
  await page.getByRole('button', { name: 'Discover competitors', exact: true }).click();
  await expect(page.getByRole('heading', { name: '2. Confirm your watchlist' })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole('button', { name: 'Remove', exact: true }).first().click();
  await page.getByRole('button', { name: /Start tracking \d+ competitors/ }).click();
  await expect(page.getByText('Your watchlist is ready.')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: 'Open your dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Your competitive edge.' })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Competitors', exact: true })
      .getByRole('heading', { level: 3 }),
  ).toHaveCount(3);
  await page.getByRole('button', { name: 'Demo controls', exact: true }).click();
  await page.getByRole('button', { name: 'Simulate competitor price cut' }).click();
  await expect(
    page.getByText('Analysis complete. The timeline and battlecard have been refreshed.'),
  ).toBeVisible({ timeout: 30_000 });
  await page.goto(`${base}/agents`);
  await expect(page.getByLabel('Agent events')).toContainText('strategize', { timeout: 20_000 });
  await page.goto(`${base}/changes`);
  await expect(page.getByRole('heading', { name: 'Change timeline', exact: true })).toBeVisible();
  await expect(page.getByText('Recommended response', { exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByLabel('before diff').first()).toBeVisible();
  await expect(page.getByLabel('after diff').first()).toBeVisible();
  await page.getByText('Captured screenshot', { exact: true }).first().click();
  await expect(page.getByRole('img').first()).toBeVisible();
  await page.goto(`${base}/battlecards`);
  await expect(page.getByText('Suggested response', { exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await page.goto(base);
  await page.getByLabel('Ask a question').fill('What has Orbitly changed this month?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.getByRole('log', { name: 'Chat messages' })).toContainText('Stored changes', {
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  await expect(page.locator('html')).toHaveClass('dark');
  await mkdir('.cache/qa', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: '.cache/qa/dashboard-dark.png', fullPage: true });
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  await page.screenshot({ path: '.cache/qa/dashboard.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert(!hasOverflow, 'Mobile page must not overflow horizontally');
  await page.screenshot({ path: '.cache/qa/mobile.png', fullPage: true });
  assert.deepEqual(errors, [], 'No browser errors');
  console.info(
    'Web smoke passed: onboarding confirmation, simulation, live feed, diff, screenshot, battlecards, streamed chat, dark mode, and mobile layout.',
  );
} finally {
  await browser.close();
}
