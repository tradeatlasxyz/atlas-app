import type {
  StrategyMetrics,
  StrategyParams,
  StrategyResult,
  StrategyTrade,
} from "./strategy-api";

export type BackendStrategyReport = Record<string, any>;

const asNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
};

const pickNumber = (...values: unknown[]): number | undefined => {
  for (const value of values) {
    const num = asNumber(value);
    if (num !== undefined) return num;
  }
  return undefined;
};

const pickString = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return undefined;
};

const normalizeAsset = (value?: string): StrategyParams["asset"] => {
  const normalized = value?.toUpperCase();
  if (normalized === "BTC" || normalized === "ETH" || normalized === "SOL" || normalized === "MULTI") {
    return normalized;
  }
  return "BTC";
};

const normalizeTimeframe = (value?: string): StrategyParams["timeframe"] => {
  const normalized = value?.toLowerCase();
  if (normalized === "15m") return "15m";
  if (normalized === "1h") return "1H";
  if (normalized === "4h") return "4H";
  if (normalized === "1d") return "1D";
  if (normalized === "1w") return "1W";
  return "1H";
};

const normalizeRisk = (value?: string): StrategyParams["risk"] => {
  const normalized = value?.toLowerCase();
  if (normalized === "conservative") return "conservative";
  if (normalized === "moderate") return "moderate";
  if (normalized === "aggressive") return "aggressive";
  if (normalized === "degen") return "degen";
  return "moderate";
};

const normalizeStrategyType = (
  value?: string
): StrategyParams["strategyType"] => {
  const normalized = value?.toLowerCase();
  if (normalized === "trend") return "trend";
  if (normalized === "meanreversion" || normalized === "mean_reversion") return "meanReversion";
  if (normalized === "momentum") return "momentum";
  if (normalized === "hybrid") return "hybrid";
  return undefined;
};

const toDateString = (value: unknown): string | undefined => {
  if (typeof value === "number") {
    const ts = value > 1e12 ? value : value * 1000;
    return new Date(ts).toISOString().split("T")[0];
  }
  if (typeof value === "string") {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString().split("T")[0];
    }
  }
  return undefined;
};

const normalizeEquityCurve = (raw: unknown): Array<{ date: string; value: number }> => {
  if (!Array.isArray(raw)) return [];
  const points: Array<{ date: string; value: number }> = [];
  for (const point of raw) {
    if (Array.isArray(point) && point.length >= 2) {
      const date = toDateString(point[0]);
      const value = asNumber(point[1]);
      if (date && value !== undefined) points.push({ date, value });
      continue;
    }
    if (typeof point === "object" && point !== null) {
      const obj = point as Record<string, unknown>;
      const date = toDateString(obj.timestamp ?? obj.time ?? obj.date ?? obj.x);
      const value = asNumber(obj.value ?? obj.equity ?? obj.y);
      if (date && value !== undefined) points.push({ date, value });
    }
  }
  return points;
};

const normalizeTrades = (raw: unknown): StrategyTrade[] => {
  if (!Array.isArray(raw)) return [];
  const trades: StrategyTrade[] = [];
  for (const trade of raw) {
    if (typeof trade !== "object" || trade === null) continue;
    const obj = trade as Record<string, unknown>;
    const timestamp = asNumber(obj.timestamp ?? obj.time ?? obj.date);
    const sideRaw = (obj.side ?? obj.direction) as string | undefined;
    const side = sideRaw?.toLowerCase() === "short" ? "short" : "long";
    const size = asNumber(obj.size ?? obj.amount ?? obj.quantity) ?? 0;
    trades.push({
      timestamp:
        timestamp !== undefined ? (timestamp > 1e12 ? timestamp : timestamp * 1000) : undefined,
      side,
      size,
      entryPrice: asNumber(obj.entryPrice ?? obj.entry_price),
      exitPrice: asNumber(obj.exitPrice ?? obj.exit_price),
      pnl: asNumber(obj.pnl ?? obj.profit),
    });
  }
  return trades;
};

export function normalizeStrategyReport(report: BackendStrategyReport): StrategyResult {
  const metricsSource = report.metrics ?? {};
  const metrics: StrategyMetrics = {
    sharpe: pickNumber(metricsSource.sharpe, metricsSource.sharpe_ratio, report.sharpe, report.sharpe_ratio) ?? 0,
    totalReturn: pickNumber(metricsSource.totalReturn, metricsSource.total_return, report.totalReturn, report.total_return) ?? 0,
    maxDrawdown: pickNumber(metricsSource.maxDrawdown, metricsSource.max_drawdown, report.maxDrawdown, report.max_drawdown) ?? 0,
    winRate: pickNumber(metricsSource.winRate, metricsSource.win_rate, report.winRate, report.win_rate) ?? 0,
    tradeCount: pickNumber(metricsSource.tradeCount, metricsSource.trade_count, report.tradeCount, report.trade_count) ?? 0,
    avgTradeDuration: pickString(metricsSource.avgTradeDuration, metricsSource.avg_trade_duration, report.avg_trade_duration) ?? "—",
  };

  const paramsSource = report.params ?? report.parameters ?? {};
  const params: StrategyParams = {
    asset: normalizeAsset(paramsSource.asset ?? report.asset),
    timeframe: normalizeTimeframe(paramsSource.timeframe ?? report.timeframe),
    risk: normalizeRisk(paramsSource.risk ?? report.risk),
    strategyType: normalizeStrategyType(paramsSource.strategyType ?? paramsSource.strategy_type ?? report.strategy_type),
  };

  const equityCurve = normalizeEquityCurve(
    report.equityCurve ?? report.equity_curve ?? report.results?.equity_curve ?? report.results?.equityCurve
  );

  return {
    id: pickString(report.id, report.strategy_id) ?? `strat-${Date.now()}`,
    params,
    metrics,
    equityCurve,
    description: pickString(report.description, report.summary) ?? "",
    generationNumber: pickNumber(report.generationNumber, report.generation_number) ?? 0,
    passedCuration: Boolean(report.passedCuration ?? report.passed_curation),
    trades: normalizeTrades(report.trades ?? report.trade_list ?? report.results?.trades),
    reportUrl: pickString(report.reportUrl, report.report_url),
  };
}
