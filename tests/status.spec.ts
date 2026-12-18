import { test, expect } from '@playwright/test';
import { BILLING, CRM, openBrief } from './helpers';

// AC5: Marking a brief Pass shows "Pass" on the inbox after a reload. (FR11)
test('marking a brief Pass or Follow-up is reflected in the inbox after a reload', async ({ page }) => {
  await openBrief(page, CRM);
  await page.getByRole('button', { name: 'Pass', exact: true }).click();
  await expect(page.getByTestId('brief-status')).toHaveText('Pass');

  await openBrief(page, BILLING);
  await page.getByRole('button', { name: 'Follow-up', exact: true }).click();
  await expect(page.getByTestId('brief-status')).toHaveText('Follow-up');

  await page.goto('/');
  await page.reload();
  await expect(page.getByTestId('inbox-row').filter({ hasText: CRM }).getByTestId('status-badge')).toHaveText('Pass');
  await expect(page.getByTestId('inbox-row').filter({ hasText: BILLING }).getByTestId('status-badge')).toHaveText('Follow-up');
  await expect(page.getByTestId('inbox-row').filter({ hasText: 'BR-1043' }).getByTestId('status-badge')).toHaveText('New');
});
