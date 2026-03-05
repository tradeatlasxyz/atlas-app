import { test, expect } from "@playwright/test";

const payload = {
  status: "success",
  generatedAt: Date.now(),
  network: 42161,
  source: {
    onchain: true,
    benchmark: "coingecko",
  },
  strategies: [
    {
      id: "btc-trend-4h",
      name: "BTC Trend 4H",
      address: "0x0000000000000000000000000000000000000001",
      asset: "BTC",
      timeframe: "4H",
      strategy: "Trend Following",
      status: "active",
      funded: true,
      sharePrice: 0.55,
      tvlUsd: 3.14,
      depositsUsd: 4.86,
      withdrawalsUsd: 0,
      netDepositsUsd: 4.86,
      pnlUsd: -1.72,
      lifetimeNavReturnPct: -44.9,
      benchmarkReturnPct: 10.2,
      alphaVsBenchmarkPct: -55.1,
      transactions: {
        total: 9,
        byType: { Approve: 7, GmxMulticall: 2 },
        lastTxAt: Date.now(),
      },
      dataQuality: {
        returnsArePlaceholder: false,
        benchmarkAvailable: true,
        historyPoints: 5,
      },
      links: {
        poolPath: "/pool/0x0000000000000000000000000000000000000001?network=42161",
        explorer: "https://arbiscan.io/address/0x0000000000000000000000000000000000000001",
      },
    },
    {
      id: "sol-trend-1d",
      name: "SOL Trend 1D",
      address: "0x6753bc8bdc68e158cdf44b8467c219ddd2242abe",
      asset: "SOL",
      timeframe: "1D",
      strategy: "Trend Following",
      status: "unfunded",
      funded: false,
      sharePrice: null,
      tvlUsd: null,
      depositsUsd: 0,
      withdrawalsUsd: 0,
      netDepositsUsd: 0,
      pnlUsd: null,
      lifetimeNavReturnPct: null,
      benchmarkReturnPct: null,
      alphaVsBenchmarkPct: null,
      transactions: {
        total: 0,
        byType: {},
        lastTxAt: null,
      },
      dataQuality: {
        returnsArePlaceholder: true,
        benchmarkAvailable: false,
        historyPoints: 0,
      },
      links: {
        poolPath: "/pool/0x6753bc8bdc68e158cdf44b8467c219ddd2242abe?network=42161",
        explorer: "https://arbiscan.io/address/0x6753bc8bdc68e158cdf44b8467c219ddd2242abe",
      },
    },
    {
      id: "eth-trend-1d",
      name: "ETH Trend 1D",
      address: "0xbb3401ce5c9669a34ee96fdeb6de65a873478335",
      asset: "ETH",
      timeframe: "1D",
      strategy: "Trend Following",
      status: "error",
      funded: false,
      sharePrice: null,
      tvlUsd: null,
      depositsUsd: 0,
      withdrawalsUsd: 0,
      netDepositsUsd: 0,
      pnlUsd: null,
      lifetimeNavReturnPct: null,
      benchmarkReturnPct: null,
      alphaVsBenchmarkPct: null,
      transactions: {
        total: 0,
        byType: {},
        lastTxAt: null,
      },
      dataQuality: {
        returnsArePlaceholder: true,
        benchmarkAvailable: false,
        historyPoints: 0,
      },
      links: {
        poolPath: "/pool/0xbb3401ce5c9669a34ee96fdeb6de65a873478335?network=42161",
        explorer: "https://arbiscan.io/address/0xbb3401ce5c9669a34ee96fdeb6de65a873478335",
      },
    },
    {
      id: "btc-momentum-1h",
      name: "BTC Momentum 1H",
      address: "0xd5aa51d85a31b041f7c40292546a66ded9249156",
      asset: "BTC",
      timeframe: "1H",
      strategy: "Momentum",
      status: "unfunded",
      funded: false,
      sharePrice: null,
      tvlUsd: null,
      depositsUsd: 0,
      withdrawalsUsd: 0,
      netDepositsUsd: 0,
      pnlUsd: null,
      lifetimeNavReturnPct: null,
      benchmarkReturnPct: null,
      alphaVsBenchmarkPct: null,
      transactions: {
        total: 0,
        byType: {},
        lastTxAt: null,
      },
      dataQuality: {
        returnsArePlaceholder: true,
        benchmarkAvailable: false,
        historyPoints: 0,
      },
      links: {
        poolPath: "/pool/0xd5aa51d85a31b041f7c40292546a66ded9249156?network=42161",
        explorer: "https://arbiscan.io/address/0xd5aa51d85a31b041f7c40292546a66ded9249156",
      },
    },
    {
      id: "baseline-marketgod",
      name: "Baseline MarketGod",
      address: "0xe2112f78ccdd01e9e33d353efb6d9cb1aa7fbece",
      asset: "BTC",
      timeframe: "4H",
      strategy: "MarketGod",
      status: "active",
      funded: true,
      sharePrice: 1.47,
      tvlUsd: 4.98,
      depositsUsd: 3.8,
      withdrawalsUsd: 0,
      netDepositsUsd: 3.8,
      pnlUsd: 1.18,
      lifetimeNavReturnPct: 47.4,
      benchmarkReturnPct: 9.8,
      alphaVsBenchmarkPct: 37.6,
      transactions: {
        total: 7,
        byType: { Approve: 5, GmxMulticall: 2 },
        lastTxAt: Date.now(),
      },
      dataQuality: {
        returnsArePlaceholder: false,
        benchmarkAvailable: true,
        historyPoints: 5,
      },
      links: {
        poolPath: "/pool/0xe2112f78ccdd01e9e33d353efb6d9cb1aa7fbece?network=42161",
        explorer: "https://arbiscan.io/address/0xe2112f78ccdd01e9e33d353efb6d9cb1aa7fbece",
      },
    },
  ],
};

test.describe("performance page", () => {
  test("renders five strategy cards and status labels", async ({ page }) => {
    await page.route("**/api/strategies/performance*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(payload),
      });
    });

    await page.goto("/performance");

    await expect(page.getByRole("heading", { name: "Live Strategy Performance" })).toBeVisible();
    await expect(page.getByText("BTC Trend 4H")).toBeVisible();
    await expect(page.getByText("SOL Trend 1D")).toBeVisible();
    await expect(page.getByText("ETH Trend 1D")).toBeVisible();
    await expect(page.getByText("BTC Momentum 1H")).toBeVisible();
    await expect(page.getByText("Baseline MarketGod")).toBeVisible();

    await expect(page.getByText("Unfunded / No live performance")).toBeVisible();
    await expect(page.getByText("Data error")).toBeVisible();
    await expect(page.getByText("Alpha vs Benchmark")).toBeVisible();
  });
});
