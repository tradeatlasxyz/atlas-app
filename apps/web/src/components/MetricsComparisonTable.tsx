"use client";

import { LiveBadge } from "./LiveBadge";
import { SimulatedBadge } from "./SimulatedBadge";

interface Metrics {
  totalReturn: number;
  sharpe: number;
  maxDrawdown: number;
  winRate: number;
  avgTradeDuration?: string;
  tradeCount?: number;
}

interface MetricsComparisonTableProps {
  liveMetrics?: Metrics;
  backtestMetrics: Metrics;
  liveLaunchDate?: string;
  backtestPeriod?: string;
}

export function MetricsComparisonTable({
  liveMetrics,
  backtestMetrics,
  liveLaunchDate = "Jan 1, 2026",
  backtestPeriod = "2 years",
}: MetricsComparisonTableProps) {
  const formatPercent = (value: number) => {
    const sign = value >= 0 ? "+" : "";
    return `${sign}${(value * 100).toFixed(1)}%`;
  };

  const metrics = [
    {
      name: "Total Return",
      live: liveMetrics ? formatPercent(liveMetrics.totalReturn) : "—",
      backtest: formatPercent(backtestMetrics.totalReturn),
      livePositive: liveMetrics ? liveMetrics.totalReturn >= 0 : null,
      backtestPositive: backtestMetrics.totalReturn >= 0,
    },
    {
      name: "Sharpe Ratio",
      live: liveMetrics?.sharpe.toFixed(2) ?? "—",
      backtest: backtestMetrics.sharpe.toFixed(2),
      livePositive: liveMetrics ? liveMetrics.sharpe >= 1.5 : null,
      backtestPositive: backtestMetrics.sharpe >= 1.5,
    },
    {
      name: "Max Drawdown",
      live: liveMetrics ? `${(liveMetrics.maxDrawdown * 100).toFixed(1)}%` : "—",
      backtest: `${(backtestMetrics.maxDrawdown * 100).toFixed(1)}%`,
      livePositive: liveMetrics ? liveMetrics.maxDrawdown >= -0.15 : null,
      backtestPositive: backtestMetrics.maxDrawdown >= -0.15,
      isNegativeBetter: true,
    },
    {
      name: "Win Rate",
      live: liveMetrics ? `${(liveMetrics.winRate * 100).toFixed(0)}%` : "—",
      backtest: `${(backtestMetrics.winRate * 100).toFixed(0)}%`,
      livePositive: liveMetrics ? liveMetrics.winRate >= 0.55 : null,
      backtestPositive: backtestMetrics.winRate >= 0.55,
    },
  ];

  if (backtestMetrics.avgTradeDuration) {
    metrics.push({
      name: "Avg Trade Duration",
      live: liveMetrics?.avgTradeDuration ?? "—",
      backtest: backtestMetrics.avgTradeDuration,
      livePositive: null,
      backtestPositive: true,
    });
  }

  if (backtestMetrics.tradeCount) {
    metrics.push({
      name: "Total Trades",
      live: liveMetrics?.tradeCount?.toString() ?? "—",
      backtest: backtestMetrics.tradeCount.toString(),
      livePositive: null,
      backtestPositive: true,
    });
  }

  return (
    <div className="card overflow-hidden">
      <div className="p-4 border-b border-border">
        <h3 className="font-bold">Key Metrics</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-background-secondary">
              <th className="px-4 py-3 text-left text-sm font-medium text-muted">Metric</th>
              <th className="px-4 py-3 text-center text-sm font-medium">
                <div className="flex items-center justify-center gap-2">
                  <SimulatedBadge size="sm" label="BACKTEST" />
                </div>
                <p className="text-xs text-muted font-normal mt-1">{backtestPeriod}</p>
              </th>
              <th className="px-4 py-3 text-center text-sm font-medium">
                <div className="flex items-center justify-center gap-2">
                  <LiveBadge size="sm" />
                </div>
                <p className="text-xs text-muted font-normal mt-1">Since {liveLaunchDate}</p>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {metrics.map((metric) => (
              <tr key={metric.name} className="hover:bg-accent/5 transition-colors">
                <td className="px-4 py-3 text-sm text-muted">{metric.name}</td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`font-semibold ${
                      metric.backtestPositive
                        ? metric.isNegativeBetter
                          ? "text-red-400"
                          : "text-green-400"
                        : ""
                    }`}
                  >
                    {metric.backtest}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  {metric.live === "—" ? (
                    <span className="text-muted">—</span>
                  ) : (
                    <span
                      className={`font-semibold ${
                        metric.livePositive !== null
                          ? metric.livePositive
                            ? metric.isNegativeBetter
                              ? "text-red-400"
                              : "text-green-400"
                            : ""
                          : ""
                      }`}
                    >
                      {metric.live}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Warning */}
      <div className="p-4 bg-yellow-500/5 border-t border-yellow-500/20">
        <div className="flex items-start gap-2 text-sm text-yellow-400">
          <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <span>
            Backtest results are simulated. Past performance is not indicative of future results.
          </span>
        </div>
      </div>
    </div>
  );
}
