import { test, expect } from "@playwright/test";

test.describe("Smoke Tests", () => {
  test("home page renders", async ({ page }, testInfo) => {
    await page.goto("/");
    // Wait for page to load
    await page.waitForLoadState("domcontentloaded");

    // Check URL to ensure we're on the right page
    const url = page.url();
    const configuredBaseURL =
      process.env.PLAYWRIGHT_BASE_URL ||
      ((testInfo.project.use as { baseURL?: string }).baseURL ?? "http://localhost:3000");
    expect(url.startsWith(configuredBaseURL)).toBe(true);

    // Wait a bit for React to hydrate
    await page.waitForTimeout(2000);

    // Check for main heading (Atlas branding)
    const heading = page.getByRole("heading", { name: /Carrying the Future|On Chain Intelligence/i });
    const headingText = page.locator("h1");

    // Try both approaches
    try {
      await expect(heading).toBeVisible({ timeout: 5000 });
    } catch {
      // Fallback: check if any h1 contains Atlas-related content
      const h1Text = await headingText.first().textContent();
      expect(h1Text?.toLowerCase()).toMatch(/carrying|on chain|intelligence|atlas/);
    }
  });

  test("social redirect routes return redirect", async ({ request }) => {
    const xUrl = process.env.NEXT_PUBLIC_X_URL || "https://x.com/tradeatlas";

    const cases: Array<{ path: string; expectedLocation: string }> = [
      { path: "/x", expectedLocation: xUrl },
    ];

    for (const c of cases) {
      const res = await request.get(c.path, { maxRedirects: 0 });
      expect([307, 308]).toContain(res.status());
      expect(res.headers()["location"]).toBe(c.expectedLocation);
    }
  });

  test("page loads without JavaScript errors", async ({ page }) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    // Filter out known non-critical errors (like wallet connection, RPC issues, Reown config)
    const criticalErrors = errors.filter(
      (e) =>
        !e.includes("wallet") &&
        !e.includes("RPC") &&
        !e.includes("403") &&
        !e.includes("400") &&
        !e.includes("network") &&
        !e.includes("MetaMask") &&
        !e.includes("Reown") &&
        !e.includes("web3modal") &&
        !e.includes("Forbidden") &&
        !e.includes("async-storage") &&
        !e.includes("pino-pretty") &&
        !e.includes("Failed to load resource"),
    );

    // Log errors for debugging if any remain
    if (criticalErrors.length > 0) {
      console.log("Critical errors found:", criticalErrors);
    }

    expect(criticalErrors.length).toBe(0);
  });

  test("all static pages load", async ({ page }) => {
    const pages = ["/", "/explore", "/my-deposits", "/stats", "/team", "/token"];

    for (const path of pages) {
      await page.goto(path, { waitUntil: "domcontentloaded" });

      // Page should have loaded (check for body or nav)
      const body = page.locator("body");
      await expect(body).toBeVisible();
    }
  });
});
