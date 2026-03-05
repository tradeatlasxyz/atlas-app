import { test, expect } from "@playwright/test";

test.describe("Form Interactions", () => {
  test("staking page shows connect wallet CTA when not connected", async ({ page }) => {
    await page.goto("/staking");
    // Don't wait for networkidle as staking page has continuous polling
    await page.waitForLoadState("domcontentloaded");

    // Wait for the staking dashboard to render
    await expect(page.getByRole("heading", { name: /stake.*atlas/i }).first()).toBeVisible({ timeout: 15000 });

    // Verify connect wallet button is visible
    await expect(page.getByRole("button", { name: /connect wallet/i }).first()).toBeVisible();
  });

  test("stats page network selector defaults to Arbitrum and includes Base", async ({ page }) => {
    await page.goto("/stats");
    await page.waitForLoadState("domcontentloaded");

    const selector = page.locator("select").first();
    await expect(selector).toBeVisible();
    await expect(selector).toHaveValue("42161");

    // Ensure Arbitrum option exists
    await expect(selector.locator('option[value="42161"]')).toHaveCount(1);
    // Ensure Base option exists and is marked coming soon
    await expect(selector.locator('option[value="8453"]')).toHaveCount(1);
    await expect(selector.locator('option[value="8453"]')).toBeDisabled();
  });
});
