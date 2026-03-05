"use client";
import { LiveTrade } from "@/lib/metrics";
import Link from "next/link";

const fmtNumber = (value: number | null | undefined, digits = 2) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: digits });
};

const fmtUsd = (value: number | null | undefined, digits = 2) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}$${value.toLocaleString(undefined, { maximumFractionDigits: digits })}`;
};

const fmtPct = (value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const pct = value * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
};

export function TradeHistoryTable({
  trades,
  blockExplorer,
}: {
  trades: LiveTrade[];
  blockExplorer: string;
}) {
  if (trades.length === 0) {
    return (
      <div className="card p-5">
        <div className="text-sm text-muted">No trade history available</div>
      </div>
    );
  }

  return (
    <div className="card p-5">
      <h3 className="text-lg font-semibold mb-4">Live Trade History</h3>
      <div className="-mx-2 overflow-x-auto px-2">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="text-muted border-b border-border">
            <tr>
              <th className="text-left py-2">Date</th>
              <th className="text-left py-2">Asset</th>
              <th className="text-left py-2">Side</th>
              <th className="text-left py-2">Size (USD)</th>
              <th className="text-left py-2">Entry</th>
              <th className="text-left py-2">Exit</th>
              <th className="text-left py-2">PnL</th>
              <th className="text-left py-2">Result</th>
              <th className="text-left py-2">Tx</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {trades.map((trade) => (
              <tr key={trade.id}>
                <td className="py-2">
                  {new Date(trade.timestamp).toLocaleDateString()}{" "}
                  {new Date(trade.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td className="py-2 font-medium">{trade.asset}</td>
                <td className="py-2">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      trade.side === "long"
                        ? "bg-green-500/20 text-green-400"
                        : "bg-red-500/20 text-red-400"
                    }`}
                  >
                    {trade.side.toUpperCase()}
                  </span>
                </td>
                <td className="py-2 tabular-nums">{fmtUsd(trade.size, 2)}</td>
                <td className="py-2 tabular-nums">${fmtNumber(trade.entryPrice, 2)}</td>
                <td className="py-2 tabular-nums">
                  {trade.exitPrice === null ? "—" : `$${fmtNumber(trade.exitPrice, 2)}`}
                </td>
                <td className="py-2 tabular-nums">
                  <div
                    className={
                      trade.pnl === null
                        ? "text-muted"
                        : trade.pnl >= 0
                          ? "text-green-400"
                          : "text-red-400"
                    }
                  >
                    {fmtUsd(trade.pnl, 2)}
                  </div>
                  <div className="text-xs text-muted">{fmtPct(trade.pnlPct)}</div>
                </td>
                <td className="py-2">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      trade.result === "win"
                        ? "bg-green-500/20 text-green-400"
                        : trade.result === "loss"
                          ? "bg-red-500/20 text-red-400"
                          : "bg-muted/20 text-muted"
                    }`}
                  >
                    {(trade.result ?? "open").toUpperCase()}
                  </span>
                </td>
                <td className="py-2">
                  {trade.txHash ? (
                    <Link
                      href={`${blockExplorer}/tx/${trade.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline"
                    >
                      View
                    </Link>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
