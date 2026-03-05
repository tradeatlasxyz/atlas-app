import { test, expect } from "@playwright/test";

test.describe("Navigation", () => {
  // Use a large viewport to show desktop navigation
  test.use({ viewport: { width: 1280, height: 720 } });

  test("home page loads and displays main elements", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(1000); // Wait for React hydration

    // Check main heading (Atlas branding)
    const heading = page.locator("h1").first();
    await expect(heading).toBeVisible({ timeout: 10000 });

    // Check navigation links exist via dropdown menus (desktop nav in top bar)
    const nav = page.getByRole("navigation").first();
    const browseMenu = nav.getByRole("button", { name: "Browse" });
    await expect(browseMenu).toBeVisible({ timeout: 10000 });
    await browseMenu.hover();
    await expect(browseMenu).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: "Explore" })).toBeVisible({ timeout: 10000 });
    await expect(nav.getByRole("link", { name: "Strategy Discovery" })).toBeVisible({ timeout: 10000 });
    await expect(nav.getByRole("link", { name: "Leaderboard" })).toBeVisible({ timeout: 10000 });

    const accountMenu = nav.getByRole("button", { name: "Account" });
    await accountMenu.hover();
    await expect(accountMenu).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: "My Deposits" })).toBeVisible({ timeout: 10000 });
    await expect(nav.getByText("Staking")).toBeVisible({ timeout: 10000 });
  });

  test("navigates to explore page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(1000);

    const nav = page.getByRole("navigation").first();
    const browseMenu = nav.getByRole("button", { name: "Browse" });
    await browseMenu.hover();
    await expect(browseMenu).toHaveAttribute("aria-expanded", "true");
    const exploreLink = nav.getByRole("link", { name: "Explore" });
    await expect(exploreLink).toBeVisible({ timeout: 10000 });
    await exploreLink.click();
    await expect(page).toHaveURL(/\/explore/, { timeout: 20000 });
  });

  test("navigates to my deposits page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(1000);

    const nav = page.getByRole("navigation").first();
    const accountMenu = nav.getByRole("button", { name: "Account" });
    await accountMenu.hover();
    await expect(accountMenu).toHaveAttribute("aria-expanded", "true");
    const myDepositsLink = nav.getByRole("link", { name: "My Deposits" });
    await expect(myDepositsLink).toBeVisible({ timeout: 10000 });
    await Promise.all([page.waitForURL("**/my-deposits", { timeout: 20000 }), myDepositsLink.click()]);
    await expect(page).toHaveURL(/\/my-deposits/);
  });

  test("navigates to leaderboard page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(1000);

    const nav = page.getByRole("navigation").first();
    const browseMenu = nav.getByRole("button", { name: "Browse" });
    await browseMenu.hover();
    await expect(browseMenu).toHaveAttribute("aria-expanded", "true");
    await nav.getByRole("link", { name: "Leaderboard" }).click({ force: true });
    // Some SPA navigations won't trigger a full "load" event; assert on URL directly.
    await expect(page).toHaveURL(/\/leaderboard/, { timeout: 20000 });
  });

  test("blog page loads", async ({ page }) => {
    await page.goto("/blog");
    await page.waitForLoadState("domcontentloaded");

    // Check for blog heading
    await expect(page.getByText(/latest insights/i)).toBeVisible({ timeout: 10000 });
  });

  test("blog article page loads", async ({ page }) => {
    await page.goto("/blog");
    await page.waitForLoadState("domcontentloaded");

    const articleLink = page.locator('a[href^="/blog/"]').first();
    if ((await articleLink.count()) === 0) {
      test.skip();
    }

    await articleLink.click();
    await expect(page).toHaveURL(/\/blog\/.+/, { timeout: 10000 });

    // Check for article content
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 10000 });
  });

  test("team page loads", async ({ page }) => {
    await page.goto("/team");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByRole("heading", { name: /The Minds Behind Atlas/i })).toBeVisible({ timeout: 10000 });
  });

  test("token page loads", async ({ page }) => {
    await page.goto("/token");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText("Tokenomics", { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("heading", { name: /\$ATLAS/i })).toBeVisible({ timeout: 10000 });
  });
});
