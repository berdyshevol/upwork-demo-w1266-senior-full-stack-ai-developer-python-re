import { test, expect } from '@playwright/test';
import { BILLING, openBrief, useMockModel } from './helpers';

// AC4: With the timeout toggle on, the analysis fails with a Retry button. After a retry
// with the toggle off, previously edited questions are unchanged. (FR12, FR13, FR10)
test('simulated timeout shows Retry, and retrying keeps edited questions', async ({ page }) => {
  await useMockModel(page);
  await openBrief(page, BILLING);

  const providerQ = page.getByTestId('question-input').first();
  await expect(providerQ).toHaveValue(/payment provider/i);
  await providerQ.fill('Stripe or Paddle?');
  await page.getByRole('button', { name: 'Add question' }).click();
  await page.getByTestId('question-input').last().fill('Is there a hard launch date?');
  await page.getByRole('button', { name: 'Save questions' }).click();
  await expect(page.getByTestId('questions-saved')).toBeVisible();

  // Edits persist across reloads (FR10)
  await page.reload();
  await expect(page.getByTestId('analysis-status')).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('question-input').first()).toHaveValue('Stripe or Paddle?');
  await expect(page.getByTestId('question-input').last()).toHaveValue('Is there a hard launch date?');

  await page.getByLabel('Simulate AI timeout').check();
  await page.getByRole('button', { name: 'Re-run analysis' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /timed out/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  // Edits are still on screen during the failure
  await expect(page.getByTestId('question-input').first()).toHaveValue('Stripe or Paddle?');

  await page.getByLabel('Simulate AI timeout').uncheck();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('analysis-status')).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('match').first()).toContainText('SaaS billing migration');
  await expect(page.getByTestId('question-input').first()).toHaveValue('Stripe or Paddle?');
  await expect(page.getByTestId('question-input').last()).toHaveValue('Is there a hard launch date?');

  // Deleting a question also persists
  await page.getByRole('button', { name: 'Delete question 2' }).click();
  await page.getByRole('button', { name: 'Save questions' }).click();
  await expect(page.getByTestId('questions-saved')).toBeVisible();
  const count = await page.getByTestId('question-input').count();
  await page.reload();
  await expect(page.getByTestId('analysis-status')).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('question-input')).toHaveCount(count);
  await expect(page.getByTestId('question-input').first()).toHaveValue('Stripe or Paddle?');
});
