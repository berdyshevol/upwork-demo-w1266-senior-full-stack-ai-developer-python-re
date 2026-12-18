import { test, expect } from '@playwright/test';
import { BILLING, BYOK_HINT, openBrief } from './helpers';

// BYOK settings: provider / key / model are saved to localStorage.byok and cleared again.
test('settings save and clear the BYOK blob, and a saved key switches the analysis off the fallback', async ({ page }) => {
  await openBrief(page, BILLING);
  await expect(page.getByText(BYOK_HINT)).toBeVisible();

  await page.goto('/settings');
  await page.getByLabel('Provider').selectOption('openai');
  await expect(page.getByLabel('OpenAI API key')).toBeVisible();
  await expect(page.getByLabel('Model')).toHaveValue('gpt-4o-mini');
  await page.getByLabel('Provider').selectOption('anthropic');
  await expect(page.getByLabel('Model')).toHaveValue('claude-haiku-4-5');
  await page.getByLabel('Anthropic API key').fill('sk-ant-test-not-real');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved in this browser only.')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('byok') ?? 'null'));
  expect(saved).toEqual({ provider: 'anthropic', apiKey: 'sk-ant-test-not-real', model: 'claude-haiku-4-5' });

  await page.getByRole('button', { name: 'Clear' }).click();
  expect(await page.evaluate(() => localStorage.getItem('byok'))).toBeNull();

  // Mock sentinel = deterministic happy path: no hint, agent source shown.
  await page.evaluate(() =>
    localStorage.setItem('byok', JSON.stringify({ provider: 'mock', apiKey: 'test', model: 'mock' })),
  );
  await openBrief(page, BILLING);
  await expect(page.getByText(BYOK_HINT)).toHaveCount(0);
  await expect(page.getByTestId('analysis-source')).toContainText('mock');
  await expect(page.getByTestId('tool-trace')).toContainText('search_library');
  await expect(page.getByTestId('tool-trace')).toContainText('get_engagement');
});
