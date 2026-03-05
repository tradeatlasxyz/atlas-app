"use client";

import { VaultPositionsResponse } from "@/lib/metrics";

const fmt = (value: number | null | undefined, digits = 2) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: digits });
};

export function OpenPositionsPanel({
  data,
}: {
  data: VaultPositionsResponse | null | undefined;
}) {
  if (!data || data.isFlat || data.positions.length === 0) {
    return (
      <div className="card p-5">
        <h3 className="text-lg font-semibold mb-4">Open Positions</h3>
        <div className="text-sm text-muted">No open positions</div>
      </div>
    );
  }

  return (
    <div className="card p-5">
      <h3 className="text-lg font-semibold mb-4">Open Positions</h3>
      <div className="-mx-2 overflow-x-auto px-2">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-muted border-b border-border">
            <tr>
              <th className="text-left py-2">Asset</th>
              <th className="text-left py-2">Direction</th>
              <th className="text-left py-2">Size</th>
              <th className="text-left py-2">Entry</th>
              <th className="text-left py-2">Current</th>
              <th className="text-left py-2">Unrealized PnL</th>
              <th className="text-left py-2">Leverage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.positions.map((position) => (
              <tr key={position.marketId}>
                <td className="py-2">{position.asset}</td>
                <td className="py-2 uppercase">{position.direction}</td>
                <td className="py-2 tabular-nums">{fmt(position.size, 4)}</td>
                <td className="py-2 tabular-nums">${fmt(position.entryPrice)}</td>
                <td className="py-2 tabular-nums">${fmt(position.currentPrice)}</td>
                <td className="py-2 tabular-nums">${fmt(position.unrealizedPnl)}</td>
                <td className="py-2 tabular-nums">{fmt(position.leverage, 2)}x</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
