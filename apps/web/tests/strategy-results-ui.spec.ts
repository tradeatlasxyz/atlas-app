import { test, expect } from '@playwright/test';

test.describe('Strategy results UI', () => {
  test.beforeEach(() => {
    if (process.env.CI === '1') {
      test.skip('Requires dev server');
    }
  });

  test('generates a strategy and renders trade list + report link', async ({ page }) => {
    await page.goto('/lab');
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByText('Configure Strategy', { exact: true })).toBeVisible({ timeout: 15000 });
    const generateButton = page.getByRole('button', { name: /Generate Strategy/i });
    await expect(generateButton).toBeVisible();
    await generateButton.click();

    // Generation can take a few seconds (mock fallback simulates delay).
    await expect(page.getByText('Strategy Results', { exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('Trade List')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View Full Report' })).toBeVisible();
  });
});
