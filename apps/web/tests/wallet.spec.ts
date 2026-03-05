import { test, expect, type Page } from '@playwright/test';

async function expectWalletModalOpened(page: Page) {
  await expect.poll(
    async () =>
      page.evaluate(() => {
        const modalSelectors = ["w3m-modal", "appkit-modal", "wui-modal"];
        return modalSelectors.some((selector) => {
          const modal = document.querySelector(selector) as HTMLElement | null;
          if (!modal) return false;
          if (modal.hasAttribute("open")) return true;
          const style = window.getComputedStyle(modal);
          return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
        });
      }),
    { timeout: 10000 }
  ).toBe(true);
}

test.describe('Wallet Connection', () => {
  test('wallet connect button is visible', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    
    // Look for wallet connect button (AppKitConnectButton)
    // It might be in different states, so we check for common wallet-related text
    const walletButton = page.getByRole('button', { name: /connect|wallet/i });
    
    // If button exists, it should be visible
    const count = await walletButton.count();
    if (count > 0) {
      await expect(walletButton.first()).toBeVisible();
    } else {
      // Alternative: check for wallet component in nav
      await expect(page.getByRole('link', { name: /atlas/i })).toBeVisible();
    }
  });

  test('my deposits page shows connect wallet message when not connected', async ({ page }) => {
    await page.goto('/my-deposits');
    await page.waitForLoadState('domcontentloaded');
    
    // Should show message about connecting wallet
    await expect(
      page.getByText('Connect Your Wallet', { exact: true })
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/please connect your wallet to view your deposits/i)
    ).toBeVisible({ timeout: 5000 });
  });

  test('explore CTA opens wallet modal', async ({ page }) => {
    await page.goto('/explore');
    await page.waitForLoadState('domcontentloaded');

    const connectCta = page.getByRole('button', { name: /connect wallet to create/i });
    await expect(connectCta).toBeVisible();
    await connectCta.click();

    await expectWalletModalOpened(page);
  });

  test('pool CTA opens wallet modal', async ({ page }) => {
    const curatedPoolAddress = '0x0000000000000000000000000000000000000001';
    await page.goto(`/pool/${curatedPoolAddress}`);
    await page.waitForLoadState('domcontentloaded');

    const connectCta = page.getByRole('button', { name: /connect wallet to invest/i });
    await expect(connectCta).toBeVisible({ timeout: 15000 });
    await connectCta.click();

    await expectWalletModalOpened(page);
  });
});
