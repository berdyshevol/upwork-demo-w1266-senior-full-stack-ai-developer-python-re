import { test, expect } from '@playwright/test';
import { BILLING, openBrief, useMockModel } from './helpers';

// AC1: Opening the billing brief shows at least one linked past project with an
// explanation and a "payment provider" open question. (FR7, FR9)
test('billing brief shows a linked past project with an explanation and a payment-provider question', async ({ page }) => {
  await useMockModel(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Subscription billing integration' })).toBeVisible();
  await page.getByRole('link', { name: 'Subscription billing integration' }).click();
  await expect(page).toHaveURL(new RegExp(`/briefs/${BILLING}$`));
  await expect(page.getByTestId('analysis-status')).toHaveAttribute('data-state', 'done');

  const requirements = page.getByTestId('requirements').getByRole('listitem');
  expect(await requirements.count()).toBeGreaterThan(0);
  await expect(page.getByTestId('requirements')).toContainText(/recurring plans/i);

  const matches = page.getByTestId('match');
  expect(await matches.count()).toBeGreaterThanOrEqual(1);
  expect(await matches.count()).toBeLessThanOrEqual(3);
  const top = matches.first();
  await expect(top.getByRole('link', { name: 'SaaS billing migration' })).toBeVisible();
  await expect(top.getByTestId('match-why')).toContainText(/proration/i);

  const questionValues = await page.getByTestId('question-input').evaluateAll((els) =>
    els.map((e) => (e as HTMLInputElement).value),
  );
  expect(questionValues.some((q) => /payment provider/i.test(q))).toBeTruthy();

  // The evidence link opens the source record (FR14)
  await top.getByRole('link', { name: 'SaaS billing migration' }).click();
  await expect(page).toHaveURL(/\/library\/P-201$/);
  await expect(page.getByRole('heading', { level: 1, name: 'SaaS billing migration' })).toBeVisible();
  await expect(page.getByText(/dunning/i).first()).toBeVisible();
});

// Read-only REST shape (FR4)
test('GET /api/briefs/[id] returns the brief as JSON', async ({ request }) => {
  const res = await request.get(`/api/briefs/${BILLING}`);
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toMatchObject({ id: BILLING, title: 'Subscription billing integration' });
  expect(typeof body.body).toBe('string');
  expect((await request.get('/api/briefs/NOPE-1')).status()).toBe(404);
});

// BYOK gate: without a key and with the shared fallback off, the seeded result shows plus the hint.
test('without a key the analysis still works from the seeded fallback and shows the BYOK hint', async ({ page }) => {
  await openBrief(page, BILLING);
  await expect(page.getByText('Choose a provider and paste your API key in Settings to enable live AI.')).toBeVisible();
  await expect(page.getByTestId('match').first()).toContainText('SaaS billing migration');
});
