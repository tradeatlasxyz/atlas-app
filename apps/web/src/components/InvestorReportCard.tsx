"use client";

import type { InvestorReport, LivePerformance } from "@/lib/metrics";
import { getSafeReportUrl } from "@/lib/report-url";

const formatPercent = (value?: number | null) => {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return `${(value * 100).toFixed(1)}%`;
};

const formatNumber = (value?: number | null, digits: number = 2) => {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return value.toFixed(digits);
};

const formatInteger = (value?: number | null) => {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return Math.round(value).toString();
};

const formatLeverage = (value?: number | null) => {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return `${value.toFixed(1)}x`;
};

const formatDelta = (live?: number | null, backtest?: number | null, asPercent: boolean = false) => {
  if (
    live === undefined ||
    live === null ||
    Number.isNaN(live) ||
    backtest === undefined ||
    backtest === null ||
    Number.isNaN(backtest)
  ) {
    return "—";
  }

  const delta = live - backtest;
  const sign = delta > 0 ? "+" : "";
  if (asPercent) {
    return `${sign}${(delta * 100).toFixed(1)}pp`;
  }
  return `${sign}${delta.toFixed(2)}`;
};

const deltaClass = (live?: number | null, backtest?: number | null) => {
  if (
    live === undefined ||
    live === null ||
    Number.isNaN(live) ||
    backtest === undefined ||
    backtest === null ||
    Number.isNaN(backtest)
  ) {
    return "text-muted";
  }

  const delta = live - backtest;
  if (delta > 0) return "text-green-400";
  if (delta < 0) return "text-red-400";
  return "text-muted";
};

export function InvestorReportCard({
  report,
  livePerformance,
  isLoading,
  isFallback,
  hasError,
}: {
  report?: InvestorReport | null;
  livePerformance?: LivePerformance | null;
  isLoading?: boolean;
  isFallback?: boolean;
  hasError?: boolean;
}) {
  if (isLoading) {
    return (
      <div className="card p-5">
        <h3 className="font-semibold mb-3">Investor Report</h3>
        <div className="text-sm text-muted">Loading investor report…</div>
      </div>
    );
  }

  if (hasError && !report) {
    return (
      <div className="card p-5">
        <h3 className="font-semibold mb-3">Investor Report</h3>
        <div className="text-sm text-amber-400">
          Unable to load investor report. Please try again shortly.
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="card p-5">
        <h3 className="font-semibold mb-3">Investor Report</h3>
        <div className="text-sm text-muted">No investor report available.</div>
      </div>
    );
  }

  const safeReportUrl = getSafeReportUrl(report.reportUrl);

  return (
    <div className="card p-5 space-y-5">
      <div>
        <h3 className="font-semibold">Investor Report</h3>
        <p className="text-xs text-muted mt-1">
          Sanitized summary — no parameters or proprietary logic.
        </p>
        {isFallback && !hasError && (
          <p className="text-xs text-amber-400 mt-1">
            Preview data shown until live report is available.
          </p>
        )}
        {isFallback && hasError && (
          <p className="text-xs text-amber-400 mt-1">
            Live report unavailable due to a fetch error. Preview data shown.
          </p>
        )}
        {!isFallback && hasError && (
          <p className="text-xs text-amber-400 mt-1">
            Live report fetch encountered an error. Data may be stale.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Win Rate</p>
          <p className="text-2xl font-bold">{formatPercent(report.winRate)}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Total Return</p>
          <p className="text-2xl font-bold">{formatPercent(report.totalReturn)}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Sharpe Ratio</p>
          <p className="text-2xl font-bold">{formatNumber(report.sharpe)}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Max Drawdown</p>
          <p className="text-2xl font-bold">{formatPercent(report.maxDrawdown)}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Total Trades</p>
          <p className="text-2xl font-bold">{formatInteger(report.tradeCount)}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Profit Factor</p>
          <p className="text-2xl font-bold">{formatNumber(report.profitFactor)}</p>
        </div>
      </div>

      {livePerformance && (
        <div className="bg-background-secondary rounded-lg p-4 space-y-3">
          <p className="text-sm font-medium">Backtest vs Live</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="rounded border border-border p-3">
              <p className="text-xs text-muted mb-2">Backtest</p>
              <div>Win Rate: {formatPercent(report.winRate)}</div>
              <div>Sharpe: {formatNumber(report.sharpe)}</div>
              <div>Total Trades: {formatInteger(report.tradeCount)}</div>
              <div>Profit Factor: {formatNumber(report.profitFactor)}</div>
            </div>
            <div className="rounded border border-border p-3">
              <p className="text-xs text-muted mb-2">Live</p>
              <div>Win Rate: {formatPercent(livePerformance.winRate)}</div>
              <div>Sharpe: {formatNumber(livePerformance.sharpe)}</div>
              <div>Total Trades: {formatInteger(livePerformance.totalTrades)}</div>
              <div>Profit Factor: {formatNumber(livePerformance.profitFactor)}</div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            <div className="rounded border border-border p-2">
              <span className="text-muted">Win Rate Δ: </span>
              <span className={deltaClass(livePerformance.winRate, report.winRate)}>
                {formatDelta(livePerformance.winRate, report.winRate, true)}
              </span>
            </div>
            <div className="rounded border border-border p-2">
              <span className="text-muted">Sharpe Δ: </span>
              <span className={deltaClass(livePerformance.sharpe, report.sharpe)}>
                {formatDelta(livePerformance.sharpe, report.sharpe)}
              </span>
            </div>
            <div className="rounded border border-border p-2">
              <span className="text-muted">Profit Factor Δ: </span>
              <span
                className={deltaClass(
                  livePerformance.profitFactor,
                  report.profitFactor
                )}
              >
                {formatDelta(
                  livePerformance.profitFactor,
                  report.profitFactor
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="bg-background-secondary rounded-lg p-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-muted">Strategy Type</p>
            <p className="font-semibold">{report.strategyType || "—"}</p>
          </div>
          <div>
            <p className="text-muted">Timeframe</p>
            <p className="font-semibold">{report.timeframe || "—"}</p>
          </div>
          <div>
            <p className="text-muted">Leverage</p>
            <p className="font-semibold">{formatLeverage(report.leverage)}</p>
          </div>
          <div>
            <p className="text-muted">Asset</p>
            <p className="font-semibold">{report.asset || "—"}</p>
          </div>
        </div>
      </div>

      {report.description && (
        <div className="bg-accent/10 rounded-lg p-4">
          <p className="text-sm font-medium mb-1">Description</p>
          <p className="text-sm text-muted">{report.description}</p>
        </div>
      )}

      {safeReportUrl && (
        <div>
          <a
            href={safeReportUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold"
          >
            View Full Report
          </a>
        </div>
      )}
    </div>
  );
}
