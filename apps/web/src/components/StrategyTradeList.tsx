"use client";

import type { StrategyTrade } from "@/lib/strategy-api";
import { formatPrice, formatPnL } from "@/lib/format";

export function StrategyTradeList({ trades }: { trades: StrategyTrade[] }) {
  if (trades.length === 0) return null;

  return (
    <div className="card p-5">
      <h3 className="font-semibold mb-4">Trade List</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted border-b border-border">
            <tr>
              <th className="text-left py-2">Time</th>
              <th className="text-left py-2">Side</th>
              <th className="text-left py-2">Size</th>
              <th className="text-left py-2">Entry</th>
              <th className="text-left py-2">Exit</th>
              <th className="text-left py-2">PnL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {trades.map((trade, idx) => {
              const hasTimestamp =
                typeof trade.timestamp === "number" && Number.isFinite(trade.timestamp);
              const date = hasTimestamp ? new Date(trade.timestamp as number) : null;
              const dateLabel = date && !Number.isNaN(date.getTime())
                ? `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "—";
              const pnlPositive = trade.pnl !== undefined ? trade.pnl >= 0 : null;
              return (
                <tr key={idx}>
                  <td className="py-2">{dateLabel}</td>
                  <td className="py-2 capitalize">{trade.side}</td>
                  <td className="py-2">{trade.size.toLocaleString()}</td>
                  <td className="py-2">
                    {formatPrice(trade.entryPrice)}
                  </td>
                  <td className="py-2">
                    {formatPrice(trade.exitPrice)}
                  </td>
                  <td className={`py-2 ${pnlPositive === null ? "text-muted" : pnlPositive ? "text-green-400" : "text-red-400"}`}>
                    {formatPnL(trade.pnl)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
