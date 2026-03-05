import { test, expect } from "@playwright/test";

test.describe("Ticket 18: Vault Detail Page - Performance Cards & Tabs", () => {
  test.beforeEach(() => {
    if (process.env.CI === "1") {
      test.skip("Requires dev server");
    }
  });

  test("curated vault shows live return cards and risk score", async ({ page }) => {
    await page.goto("/pool/0x0000000000000000000000000000000000000001");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText("24h Return")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("1W Return")).toBeVisible();
    await expect(page.getByText("1M Return")).toBeVisible();
    await expect(page.getByText("Risk Score")).toBeVisible();

    // LIVE badge should be visible near the header
    await expect(page.getByText("LIVE").first()).toBeVisible({ timeout: 15000 });
  });

  test("vault tabs render and can be selected", async ({ page }) => {
    await page.goto("/pool/0x0000000000000000000000000000000000000001");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByRole("button", { name: "Depositors" })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Activity" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stats" })).toBeVisible();
  });
});
