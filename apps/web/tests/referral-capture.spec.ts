import { expect, test } from "@playwright/test";

const CURATED_POOL_ADDRESS = "0x0000000000000000000000000000000000000001";
const BYTES32_REFERRAL_CODE = "0x1111111111111111111111111111111111111111111111111111111111111111";

test.describe("Referral Capture", () => {
  test("captures ref query param, cleans URL, and stores referral code", async ({ page }) => {
    await page.goto(`/pool/${CURATED_POOL_ADDRESS}?ref=${BYTES32_REFERRAL_CODE}`);
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText("Pending referral code detected", { exact: true })).toBeVisible({ timeout: 8000 });

    await expect.poll(() => new URL(page.url()).search, { timeout: 8000 }).not.toContain("ref=");

    const storedCodes = await page.evaluate(() => ({
      bytes32: localStorage.getItem("atlas_referral_code_bytes32"),
      legacy: localStorage.getItem("atlas_referral_code"),
      dotted: localStorage.getItem("atlas.referral.code"),
    }));

    expect(storedCodes.bytes32).toBe(BYTES32_REFERRAL_CODE);
    expect(storedCodes.legacy).toBe(BYTES32_REFERRAL_CODE);
    expect(storedCodes.dotted).toBe(BYTES32_REFERRAL_CODE);
  });

  test("shows referral attribution transparency section on pool page", async ({ page }) => {
    await page.goto(`/pool/${CURATED_POOL_ADDRESS}`);
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText("Referral Attribution", { exact: true })).toBeVisible();
    await expect(
      page.getByText(/Connect your wallet to view your referral attribution|No referral is bound to your wallet for this vault yet|Referral registry is not configured on this network yet|Loading referral attribution/)
    ).toBeVisible();
  });

  test("ignores invalid referral query values that fail code validation", async ({ page }) => {
    const invalidReferral = "invalid-code-with-hyphen";
    await page.goto(`/pool/${CURATED_POOL_ADDRESS}?ref=${invalidReferral}`);
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText("Pending referral code detected", { exact: true })).toHaveCount(0);

    const storedCodes = await page.evaluate(() => ({
      bytes32: localStorage.getItem("atlas_referral_code_bytes32"),
      legacy: localStorage.getItem("atlas_referral_code"),
      dotted: localStorage.getItem("atlas.referral.code"),
    }));

    expect(storedCodes.bytes32).toBeNull();
    expect(storedCodes.legacy).toBeNull();
    expect(storedCodes.dotted).toBeNull();
  });
});
