import type { InvestorReport } from "./metrics";

const DEFAULT_FALLBACK_REPORT: InvestorReport = {
  winRate: 0.58,
  totalReturn: 0.42,
  sharpe: 1.9,
  maxDrawdown: -0.05,
  tradeCount: 124,
  profitFactor: 1.42,
  leverage: 3.5,
  strategyType: "Momentum",
  timeframe: "1H",
  asset: "ETH",
  description: "AI-managed momentum strategy focused on risk-adjusted returns.",
  reportUrl: "/reports/sample.html",
};

export const getFallbackInvestorReport = (_address: string): InvestorReport => {
  return { ...DEFAULT_FALLBACK_REPORT };
};
