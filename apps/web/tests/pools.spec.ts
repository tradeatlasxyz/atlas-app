import { test, expect } from "@playwright/test";

test.describe("Pools Display", () => {
  test("home page shows hero + key stats", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Key stats live in the Proof of Performance section.
    const tvlLabel = page.getByText(/Total Value Locked/i).first();
    await tvlLabel.scrollIntoViewIfNeeded();
    await expect(tvlLabel).toBeVisible();
    await expect(page.getByText(/Active Vaults/i).first()).toBeVisible();
  });

  test("home page uses the new structure and removes Insights + Tokenomics", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    // New homepage sections
    const headings = [
      /What Atlas Actually Does/i,
      /Featured Vaults/i,
      /How It Works/i,
      /Why Atlas Wins/i,
      /Proof of Performance/i,
    ];

    for (const name of headings) {
      const heading = page.getByRole("heading", { name });
      await expect(heading).toBeAttached();
      await heading.scrollIntoViewIfNeeded();
      await expect(heading).toBeVisible();
    }

    // Removed from homepage
    await expect(page.getByText(/Tokenomics/i)).toHaveCount(0);
    await expect(page.getByText(/Latest Insights/i)).toHaveCount(0);
  });

  test("home page sections follow product-first order", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const ids = [
      "what-atlas-does",
      "featured-vaults",
      "how-it-works",
      "why-atlas-wins",
      "proof-of-performance",
    ];

    const positions = await page.evaluate((sectionIds) => {
      return sectionIds.map((id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return rect.top + window.scrollY;
      });
    }, ids);

    expect(positions.every((p) => typeof p === "number")).toBeTruthy();
    for (let i = 1; i < positions.length; i++) {
      expect((positions[i] as number) > (positions[i - 1] as number)).toBeTruthy();
    }
  });

  test("explore page loads and renders vault cards or empty state", async ({ page }) => {
    await page.goto("/explore");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Loading vaults/i)).toBeHidden({ timeout: 15000 });
    // Either we have at least one vault card link, or we show an empty state.
    const vaultLinks = page.locator('a[href^="/pool/"]');
    const vaultCount = await vaultLinks.count();
    if (vaultCount > 0) {
      await expect(vaultLinks.first()).toBeVisible();
    } else {
      await expect(page.getByText(/No vaults found/i).first()).toBeVisible();
    }
  });
});
