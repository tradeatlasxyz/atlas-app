import { test, expect, type Page } from "@playwright/test";

async function hoverChart(page: Page, xRatio = 0.6, yRatio = 0.45) {
  const chart = page.getByTestId("atlas-performance-chart");
  await expect(chart).toBeVisible({ timeout: 15_000 });
  await chart.scrollIntoViewIfNeeded();

  const box = await chart.boundingBox();
  if (!box) {
    throw new Error("Unable to determine landing chart bounding box");
  }

  await page.mouse.move(box.x + box.width * xRatio, box.y + box.height * yRatio);
}

test.describe("Landing chart tooltip", () => {
  test("shows trading-style timestamp, value, and change on hover", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    await hoverChart(page, 0.62, 0.45);

    const tooltip = page.getByTestId("atlas-chart-tooltip");
    const tooltipTimestamp = page.getByTestId("atlas-chart-tooltip-timestamp");
    const tooltipValue = page.getByTestId("atlas-chart-tooltip-value");
    const tooltipChange = page.getByTestId("atlas-chart-tooltip-change");

    await expect(tooltip).toBeVisible();
    await expect(tooltipTimestamp).toContainText(/\b\d{4}\b/);
    await expect(tooltipTimestamp).toContainText(/\d{1,2}:\d{2}/);
    await expect(tooltipTimestamp).toContainText(/\b(?:GMT[+-]?\d{0,2}|UTC|[A-Z]{2,5})\b/);

    await expect(tooltipValue).toContainText(/^\$\d+\.\d{4}$/);
    await expect(tooltipChange).toContainText(/[+-]?\$\d+\.\d{4}\s*\([+-]?\d+\.\d{2}%\)/);
  });

  test("shows N/A change for the first visible data point", async ({ page }) => {
    await page.route("**/api/pool/**/history*", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ status: "fail", msg: "simulated history outage" }),
      });
    });

    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const dashboard = page.locator("#atlas-dashboard-section");
    await dashboard.getByRole("button", { name: /^1W$/ }).click();

    const tooltipChange = page.getByTestId("atlas-chart-tooltip-change");
    const tooltip = page.getByTestId("atlas-chart-tooltip");
    let foundNoPriorPoint = false;
    for (const xRatio of [0.05, 0.08, 0.1, 0.12, 0.15]) {
      await hoverChart(page, xRatio, 0.45);
      if (!(await tooltip.isVisible())) {
        continue;
      }

      const changeText = await tooltipChange.textContent({ timeout: 1000 });
      if (changeText?.includes("N/A")) {
        foundNoPriorPoint = true;
        break;
      }
    }

    expect(foundNoPriorPoint).toBeTruthy();
  });

  test("falls back gracefully when live history API fails", async ({ page }) => {
    await page.route("**/api/pool/**/history*", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ status: "fail", msg: "simulated history outage" }),
      });
    });

    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const dashboard = page.locator("#atlas-dashboard-section");
    await dashboard.getByRole("button", { name: /^1W$/ }).click();
    await dashboard.getByRole("button", { name: /^ALL$/ }).click();

    await hoverChart(page, 0.58, 0.4);

    await expect(page.getByTestId("atlas-chart-tooltip")).toBeVisible();
    await expect(page.getByTestId("atlas-chart-tooltip-timestamp")).toContainText(/\d{1,2}:\d{2}/);
    await expect(page.getByTestId("atlas-chart-tooltip-value")).toContainText(/^\$\d+\.\d{4}$/);
  });
});
