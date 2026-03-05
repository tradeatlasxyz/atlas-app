/**
 * Strategy API client for the Atlas algo-engine
 */

import { atlasApi, requestAtlas } from "./atlas-api";
import { normalizeStrategyReport } from "./strategy-report";

export interface StrategyParams {
  asset: "BTC" | "ETH" | "SOL" | "MULTI";
  timeframe: "15m" | "1H" | "4H" | "1D" | "1W";
  risk: "conservative" | "moderate" | "aggressive" | "degen";
  strategyType?: "trend" | "meanReversion" | "momentum" | "hybrid";
}

export interface StrategyMetrics {
  sharpe: number;
  totalReturn: number;
  maxDrawdown: number;
  winRate: number;
  tradeCount: number;
  avgTradeDuration: string;
}

export interface StrategyTrade {
  timestamp?: number;
  side: "long" | "short";
  size: number;
  entryPrice?: number;
  exitPrice?: number;
  pnl?: number;
}

export interface StrategyResult {
  id: string;
  params: StrategyParams;
  metrics: StrategyMetrics;
  equityCurve: Array<{ date: string; value: number }>;
  description: string;
  generationNumber: number;
  passedCuration: boolean;
  trades?: StrategyTrade[];
  reportUrl?: string;
}

/**
 * Generate a new strategy based on parameters
 * In production, this would call the algo-engine API
 */
export async function generateStrategy(params: StrategyParams): Promise<StrategyResult> {
  const data = await requestAtlas(atlasApi.post("/strategy/generate", params));
  const report = (data as any)?.report ?? (data as any)?.result ?? data;
  return normalizeStrategyReport(report);
}

/**
 * Check if strategy passes curation thresholds
 */
export function checkCurationThresholds(metrics: StrategyMetrics): {
  passed: boolean;
  checks: Array<{ name: string; passed: boolean; value: string; threshold: string }>;
} {
  const checks = [
    {
      name: "Sharpe Ratio",
      passed: metrics.sharpe >= 1.5,
      value: metrics.sharpe.toFixed(2),
      threshold: "≥ 1.5",
    },
    {
      name: "Max Drawdown",
      passed: metrics.maxDrawdown >= -0.2,
      value: `${(metrics.maxDrawdown * 100).toFixed(1)}%`,
      threshold: "≥ -20%",
    },
    {
      name: "Win Rate",
      passed: metrics.winRate >= 0.55,
      value: `${(metrics.winRate * 100).toFixed(1)}%`,
      threshold: "≥ 55%",
    },
  ];

  return {
    passed: checks.every((c) => c.passed),
    checks,
  };
}
