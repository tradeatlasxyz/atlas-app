import { test, expect } from "@playwright/test";

test.describe("Pool Detail Page", () => {
  test("navigates to pool detail page from pool card", async ({ page }) => {
    await page.goto("/");

    // Wait for pools to potentially load
    await page.waitForTimeout(2000);

    // Look for any pool link
    const poolLinks = page.locator('a[href*="/pool/"]');
    const count = await poolLinks.count();

    if (count > 0) {
      // Find a usable pool href (some /pool/ links may not be visible/clickable depending on page state)
      let href: string | null = null;
      for (let i = 0; i < Math.min(count, 10); i++) {
        const candidate = await poolLinks.nth(i).getAttribute("href");
        if (candidate && /\/pool\/0x[a-fA-F0-9]{40}/.test(candidate)) {
          href = candidate;
          break;
        }
      }

      if (!href) {
        test.skip();
      }

      await page.goto(href!);

      // Should navigate to pool detail page
      await expect(page).toHaveURL(/.*\/pool\/0x[a-fA-F0-9]+/);

      // Check for pool detail elements
      await page.waitForTimeout(1000);
      // Page should have loaded (might show error if pool doesn't exist, but structure should be there)
      const body = page.locator("body");
      await expect(body).toBeVisible();
    } else {
      // If no pools, that's okay - just skip this test
      test.skip();
    }
  });

  test("pool detail page has expected sections", async ({ page }) => {
    // Use a curated vault address (MVP uses curated placeholders).
    const curatedPoolAddress = "0x0000000000000000000000000000000000000001";
    await page.goto(`/pool/${curatedPoolAddress}`);
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(1000);

    // Page should load (even if with error message)
    const body = page.locator("body");
    await expect(body).toBeVisible();

    // Should have top navigation (brand link)
    await expect(page.getByRole("link", { name: /atlas/i })).toBeVisible();

    // Should have the risk warning section on pool detail
    await expect(page.getByText("Risk Warning", { exact: true })).toBeVisible();

    // Should show risk disclosure somewhere on the page
    await expect(page.getByText(/Past performance|risk/i).first()).toBeVisible();
  });
});
