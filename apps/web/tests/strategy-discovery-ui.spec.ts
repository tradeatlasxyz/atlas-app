import { test, expect } from '@playwright/test';

test.describe('Strategy discovery UI', () => {
  test.beforeEach(() => {
    if (process.env.CI === '1') {
      test.skip('Requires dev server');
    }
  });

  test('renders filters and featured segmentation', async ({ page }) => {
    await page.goto('/strategies/discovery');

    await expect(page.getByText('Strategy Discovery Feed')).toBeVisible();
    await expect(page.getByText('Curation Pass')).toBeVisible();

    // Featured section only appears if API returns featured strategies.
    // The key acceptance criteria here is that the toggle exists and is functional.
    const featuredToggle = page.getByLabel('Featured only');
    await expect(featuredToggle).toBeVisible();
    await featuredToggle.check();
    await expect(featuredToggle).toBeChecked();
  });
});
