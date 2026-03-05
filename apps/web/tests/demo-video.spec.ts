import { test, expect } from "@playwright/test";

test.use({ video: "on" });

test.describe("Landing demo video", () => {
  test("scroll through full landing page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(1500);

    const totalHeight = await page.evaluate(() => document.body.scrollHeight);
    const viewportHeight = page.viewportSize()?.height ?? 900;
    const step = Math.floor(viewportHeight * 0.7);

    for (let y = 0; y < totalHeight - viewportHeight; y += step) {
      await page.mouse.wheel(0, step);
      await page.waitForTimeout(900);
    }

    await page.waitForTimeout(2000);

    for (let y = totalHeight - viewportHeight; y > 0; y -= step) {
      await page.mouse.wheel(0, -step);
      await page.waitForTimeout(450);
    }

    await page.waitForTimeout(1200);
  });
});
