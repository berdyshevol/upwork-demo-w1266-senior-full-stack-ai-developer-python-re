import { test, expect } from '@playwright/test';

// AC2: Importing a CSV that repeats an existing ID reports "1 updated" and the inbox
// count does not grow for that ID. (FR2, FR3)
test('importing a CSV with a repeated ID upserts instead of duplicating', async ({ page }) => {
  await page.goto('/');
  const rows = page.getByTestId('inbox-row');
  await expect(rows).toHaveCount(3);

  const csv = [
    'id,title,body',
    'BR-1042,CRM contact sync (revised),"Keep HubSpot contacts and deals in sync with our Postgres app, both directions, near real time."',
    'BR-2001,Clinic appointment reminders,"Patients book online; we need SMS reminders 24h before and a waitlist when slots free up."',
  ].join('\n');
  await page.getByLabel('CSV text').fill(csv);
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByTestId('import-summary')).toHaveText('1 created, 1 updated');

  await expect(rows).toHaveCount(4);
  await expect(page.getByTestId('inbox-row').filter({ hasText: 'BR-1042' })).toHaveCount(1);
  await expect(page.getByTestId('inbox-row').filter({ hasText: 'BR-1042' })).toContainText('CRM contact sync (revised)');

  // Importing the same CSV again only updates.
  await page.getByLabel('CSV text').fill(csv);
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByTestId('import-summary')).toHaveText('0 created, 2 updated');

  await page.reload();
  await expect(page.getByTestId('inbox-row')).toHaveCount(4);
  await page.getByRole('link', { name: 'Clinic appointment reminders' }).click();
  await expect(page.getByTestId('brief-body')).toContainText('SMS reminders');
  await expect(page.getByTestId('analysis-status')).toHaveAttribute('data-state', 'done');
});
