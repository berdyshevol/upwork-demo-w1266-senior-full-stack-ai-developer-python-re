import { test, expect } from '@playwright/test';
import { FIRMWARE, openBrief, useMockModel } from './helpers';

// AC3: The firmware brief shows "No relevant past project found". (FR8)
test('firmware brief shows "No relevant past project found" and no weak matches', async ({ page }) => {
  await useMockModel(page);
  await openBrief(page, FIRMWARE);
  await expect(page.getByText('No relevant past project found')).toBeVisible();
  await expect(page.getByTestId('match')).toHaveCount(0);
  expect(await page.getByTestId('requirements').getByRole('listitem').count()).toBeGreaterThan(0);
});
