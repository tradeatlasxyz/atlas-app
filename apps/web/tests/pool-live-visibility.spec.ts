import { expect, test } from "@playwright/test";

test.describe("Pool live visibility sections", () => {
  test("renders live data sections on pool detail page", async ({ page }) => {
    const curatedPoolAddress = "0x0000000000000000000000000000000000000001";
    await page.goto(`/pool/${curatedPoolAddress}`);
    await page.waitForLoadState("domcontentloaded");

    // Trade history can be either populated (table header visible) or empty (empty-state copy).
    await expect
      .poll(async () => {
        if (await page.getByText("Live Trade History").isVisible()) return "populated";
        if (await page.getByText("No trade history available").isVisible()) return "empty";
        return "pending";
      })
      .toMatch(/^(populated|empty)$/);
    await expect(
      page.getByRole("heading", { name: "Live Performance" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Open Positions" })).toBeVisible();
  });

  test("renders return tiles with real or empty-state values", async ({
    page,
  }) => {
    const curatedPoolAddress = "0x0000000000000000000000000000000000000001";
    await page.goto(`/pool/${curatedPoolAddress}`);
    await page.waitForLoadState("domcontentloaded");

    // Accept either empty-state copy or real percentage data from runtime sources.
    await expect
      .poll(async () => {
        const insufficientDataVisible = await page
          .getByText("Insufficient data")
          .first()
          .isVisible()
          .catch(() => false);
        if (insufficientDataVisible) return "empty";

        const percentValueCount = await page.getByText(/-?\d+(?:\.\d+)?%/).count();
        if (percentValueCount > 0) return "data";

        return "pending";
      })
      .toMatch(/^(empty|data)$/);
  });
});
