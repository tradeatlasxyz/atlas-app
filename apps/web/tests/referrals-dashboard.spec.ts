import { expect, test } from "@playwright/test";

const MOCK_STATS = {
  referredDeposits: 21,
  uniqueReferrers: 8,
  uniqueReferredUsers: 19,
  referredVolumeWei: "1250000000",
  claimedRewardsWei: "250000000",
};

test.describe("Referrals Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/referrals/stats*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_STATS),
      });
    });
  });

  test("shows connect prompt and aggregate stats when wallet is disconnected", async ({ page }) => {
    await page.goto("/referrals");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByTestId("referrals-connect-prompt")).toBeVisible();
    await expect(page.getByText("Connect your wallet to create a referral code and claim rewards.")).toBeVisible();

    await expect(page.getByText("21")).toBeVisible();
    await expect(page.getByText("8")).toBeVisible();
    await expect(page.getByText("$1,250")).toBeVisible();
  });

  test("includes referrals in account navigation", async ({ page }) => {
    await page.goto("/referrals");
    await page.waitForLoadState("domcontentloaded");

    // The dropdown opens on hover on desktop, so we need to hover over the Account button
    await page.getByRole("button", { name: /Account/i }).hover();
    await expect(page.getByRole("link", { name: "Referrals" })).toBeVisible({ timeout: 5000 });
  });
});
