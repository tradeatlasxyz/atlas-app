"use client";

import { LivePerformance } from "@/lib/metrics";

const fmtPct = (value: number | null | undefined, scale = 1) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const display = value * scale;
  const sign = display > 0 ? "+" : "";
  return `${sign}${display.toFixed(2)}%`;
};

const fmtUsd = (value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
};

export function LivePerformancePanel({ data }: { data: LivePerformance | null | undefined }) {
  const stat = data ?? null;
  return (
    <div className="card p-5">
      <h3 className="text-lg font-semibold mb-4">Live Performance</h3>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <MetricTile label="Win Rate" value={fmtPct(stat?.winRate, 100)} />
        <MetricTile label="Sharpe" value={stat?.sharpe?.toFixed(2) ?? "—"} />
        <MetricTile label="Realized PnL" value={fmtUsd(stat?.realizedPnlUsd)} />
        <MetricTile label="Unrealized PnL" value={fmtUsd(stat?.unrealizedPnlUsd)} />
        <MetricTile label="Trades" value={stat ? String(stat.totalTrades) : "—"} />
      </div>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface/70 px-3 py-3">
      <div className="text-xl font-display font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="text-[11px] text-foreground/50 mt-0.5">{label}</div>
    </div>
  );
}
