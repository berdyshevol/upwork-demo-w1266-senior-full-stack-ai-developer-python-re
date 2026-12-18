import { expect, type Page } from '@playwright/test';

export const BILLING = 'BR-1041';
export const CRM = 'BR-1042';
export const FIRMWARE = 'BR-1043';

export const BYOK_HINT = 'Choose a provider and paste your API key in Settings to enable live AI.';

/** Seed the BYOK sentinel the app treats as a deterministic mock model. */
export async function useMockModel(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'byok',
      JSON.stringify({ provider: 'mock', apiKey: 'test', model: 'mock' }),
    );
  });
}

/** Open a brief and wait until the analysis panel has finished loading. */
export async function openBrief(page: Page, id: string) {
  await page.goto(`/briefs/${id}`);
  await expect(page.getByTestId('analysis-status')).toHaveAttribute('data-state', 'done');
}
