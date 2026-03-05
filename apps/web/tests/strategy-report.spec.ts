import { test, expect } from "@playwright/test";
import { getSafeReportUrl } from "../src/lib/report-url";
import { normalizeStrategyReport } from "../src/lib/strategy-report";

test.describe("strategy report normalization", () => {
  test("normalizes equity curve from multiple backend shapes", () => {
    const reportA = normalizeStrategyReport({
      equity_curve: [
        [1705968000, 10000],
        [1706054400, 10500],
      ],
      sharpe_ratio: 1.5,
      total_return: 0.2,
      max_drawdown: -0.1,
      win_rate: 0.6,
      trade_count: 10,
      avg_trade_duration: "1d",
      asset: "BTC",
      timeframe: "4h",
      risk: "moderate",
    } as any);

    expect(reportA.equityCurve.length).toBe(2);
    expect(reportA.equityCurve[0]?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(reportA.equityCurve[0]?.value).toBe(10000);

    const reportB = normalizeStrategyReport({
      results: {
        equityCurve: [
          { timestamp: 1705968000000, equity: 10000 },
          { time: 1706054400000, value: 10100 },
        ],
      },
      metrics: {
        sharpe: "1.7",
        totalReturn: "0.3",
        maxDrawdown: "-0.12",
        winRate: "0.58",
        tradeCount: "42",
        avgTradeDuration: "4.2 days",
      },
      params: { asset: "ETH", timeframe: "1h", risk: "aggressive" },
    } as any);

    expect(reportB.equityCurve.length).toBe(2);
    expect(reportB.metrics.sharpe).toBeCloseTo(1.7);
    expect(reportB.metrics.tradeCount).toBe(42);
  });

  test("normalizes trades from backend shapes", () => {
    const normalized = normalizeStrategyReport({
      trades: [
        {
          timestamp: 1705968000,
          side: "short",
          size: "1.25",
          entry_price: "42000",
          exit_price: "41000",
          pnl: "-1250.5",
        },
      ],
      sharpe_ratio: 1.1,
      total_return: 0.1,
      max_drawdown: -0.2,
      win_rate: 0.55,
      trade_count: 1,
      avg_trade_duration: "1d",
      asset: "BTC",
      timeframe: "1h",
      risk: "moderate",
    } as any);

    expect(normalized.trades?.length).toBe(1);
    expect(normalized.trades?.[0]?.side).toBe("short");
    expect(typeof normalized.trades?.[0]?.timestamp).toBe("number");
    expect(normalized.trades?.[0]?.timestamp).toBeGreaterThan(1e12); // normalized to ms
    expect(normalized.trades?.[0]?.entryPrice).toBeCloseTo(42000);
    expect(normalized.trades?.[0]?.pnl).toBeCloseTo(-1250.5);
  });
});

test.describe("strategy report guards", () => {
  test("sanitizes report URLs", () => {
    expect(getSafeReportUrl("javascript:alert(1)")).toBeUndefined();
    expect(getSafeReportUrl("data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==")).toBeUndefined();
    expect(getSafeReportUrl("//evil.example.com/report.html")).toBeUndefined();
    expect(getSafeReportUrl("https://reports.example.com/report.html")).toBe("https://reports.example.com/report.html");
    expect(getSafeReportUrl("/reports/sample.html")).toBe("/reports/sample.html");
  });

  test("keeps missing trade timestamps undefined", () => {
    const report = normalizeStrategyReport({
      metrics: { sharpe: 1.2, total_return: 0.3, max_drawdown: -0.1, win_rate: 0.55, trade_count: 2 },
      trades: [{ side: "long", size: 1, entry_price: 42000, exit_price: 43000, pnl: 100 }],
    });

    expect(report.trades).toHaveLength(1);
    expect(report.trades?.[0].timestamp).toBeUndefined();
  });

  test("normalizes equity curve arrays and trade list data", () => {
    const report = normalizeStrategyReport({
      metrics: { sharpe: 1.3, total_return: 0.4, max_drawdown: -0.1, win_rate: 0.57, trade_count: 3 },
      equity_curve: [
        ["2026-01-01T00:00:00Z", 1],
        ["2026-01-02T00:00:00Z", 1.1],
      ],
      trades: [{ timestamp: 1704067200, side: "short", size: 0.5, entry_price: 43000, exit_price: 42000, pnl: 50 }],
    });

    expect(report.equityCurve).toHaveLength(2);
    expect(report.equityCurve[0].date).toBe("2026-01-01");
    expect(report.trades).toHaveLength(1);
    expect(report.trades?.[0].side).toBe("short");
    expect(report.trades?.[0].timestamp).toBe(1704067200 * 1000);
  });
});
