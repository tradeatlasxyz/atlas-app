import { test, expect } from "@playwright/test";

test.describe("strategy lab", () => {
  test.beforeEach(() => {
    if (process.env.CI === "1") {
      test.skip("Requires dev server");
    }
  });

  test("generates a strategy and renders results (equity curve, metrics, trades, report link)", async ({ page }) => {
    await page.goto("/lab");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText("Configure Strategy", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: /Generate Strategy/i })).toBeVisible();

    await page.getByRole("button", { name: /Generate Strategy/i }).click();

    // Generation can take a few seconds (mock fallback simulates delay).
    await expect(page.getByText("Strategy Results", { exact: true })).toBeVisible({ timeout: 30000 });

    // Equity curve section
    await expect(page.getByText(/Equity Curve \(Backtest\)/i)).toBeVisible();
    const chartPath = page.locator("svg path").first();
    await expect(chartPath).toHaveAttribute("d", /.+/);

    // Metrics grid
    await expect(page.getByText(/Sharpe Ratio/i).first()).toBeVisible();
    await expect(page.getByText(/Max Drawdown/i).first()).toBeVisible();
    await expect(page.getByText(/Win Rate/i).first()).toBeVisible();
    await expect(page.getByText(/Total Trades/i).first()).toBeVisible();
    await expect(page.getByText(/Avg Duration/i).first()).toBeVisible();
    await expect(page.getByText(/Risk Profile/i).first()).toBeVisible();

    // Trade list is shown when trades exist
    await expect(page.getByText("Trade List", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("columnheader", { name: "Time" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Side" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "PnL" })).toBeVisible();

    // Report link is present and safe (relative /reports path)
    const reportLink = page.getByRole("link", { name: /View Full Report/i });
    await expect(reportLink).toBeVisible();
    await expect(reportLink).toHaveAttribute("href", /^\/reports\//);
  });
});

