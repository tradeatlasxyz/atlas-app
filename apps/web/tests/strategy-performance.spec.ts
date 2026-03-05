import { test, expect } from "@playwright/test";
import {
  calculateAlphaVsBenchmarkPct,
  calculateLifetimeNavReturnPct,
  calculateNetDepositsUsd,
  calculatePnlUsd,
  resolveStrategyStatus,
} from "../src/lib/strategy-performance";

test.describe("strategy performance calculators", () => {
  test("computes net deposits and pnl", () => {
    const netDeposits = calculateNetDepositsUsd(10, 2.5);
    expect(netDeposits).toBeCloseTo(7.5, 8);

    const pnl = calculatePnlUsd(9, netDeposits);
    expect(pnl).toBeCloseTo(1.5, 8);
  });

  test("computes lifetime nav return", () => {
    expect(calculateLifetimeNavReturnPct(1, 1.5)).toBeCloseTo(50, 8);
    expect(calculateLifetimeNavReturnPct(1, 0.5)).toBeCloseTo(-50, 8);
    expect(calculateLifetimeNavReturnPct(0, 1)).toBeNull();
    expect(calculateLifetimeNavReturnPct(null, 1)).toBeNull();
  });

  test("computes alpha vs benchmark", () => {
    expect(calculateAlphaVsBenchmarkPct(12, 8)).toBeCloseTo(4, 8);
    expect(calculateAlphaVsBenchmarkPct(-10, -20)).toBeCloseTo(10, 8);
    expect(calculateAlphaVsBenchmarkPct(null, 5)).toBeNull();
  });

  test("resolves strategy status", () => {
    expect(resolveStrategyStatus({ totalSupply: 1.2, depositsCount: 1 })).toBe("active");
    expect(resolveStrategyStatus({ totalSupply: 0, depositsCount: 0 })).toBe("unfunded");
    expect(resolveStrategyStatus({ totalSupply: 0, depositsCount: 0, hasError: true })).toBe("error");
  });
});
