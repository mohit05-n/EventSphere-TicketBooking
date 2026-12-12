import { expect, test } from '@playwright/test';

test('renders EventSphere entry page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('EventSphere')).toBeVisible();
});
