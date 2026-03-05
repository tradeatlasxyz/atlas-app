"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { fetchStrategyDiscoveries } from "@/lib/strategy-discovery";

export default function PrivateStrategiesPage() {
  const [page, setPage] = useState(1);
  const limit = 25;

  const { data, isLoading, error } = useQuery({
    queryKey: ["privateStrategies", page, limit],
    queryFn: () => fetchStrategyDiscoveries({ page, limit, sort: "latest" }),
    staleTime: 30_000,
  });

  const rows = useMemo(() => data?.strategies || [], [data]);

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      <div className="max-w-7xl mx-auto px-4 pb-16">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-display font-semibold">Strategies (Private)</h1>
            <p className="text-sm text-muted mt-1">
              Internal view for reviewing deployable strategies and their live linkage.
            </p>
          </div>
          <div className="text-xs text-muted tabular-nums">
            {data ? `Total: ${data.total}` : ""}
          </div>
        </div>

        <div className="card mt-6 overflow-hidden">
          {error && (
            <div className="p-4 text-sm text-red-400 bg-red-500/10 border-b border-red-500/30">
              Failed to load strategies.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-[980px] w-full text-sm">
              <thead className="text-xs uppercase tracking-wide text-foreground/50 border-b border-border">
                <tr>
                  <th className="text-left p-3">Name</th>
                  <th className="text-left p-3">Asset</th>
                  <th className="text-left p-3">TF</th>
                  <th className="text-left p-3">Type</th>
                  <th className="text-right p-3">Win</th>
                  <th className="text-right p-3">Sharpe</th>
                  <th className="text-right p-3">DD</th>
                  <th className="text-right p-3">Return</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-left p-3">Vault</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td className="p-4 text-muted" colSpan={10}>
                      Loading…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td className="p-4 text-muted" colSpan={10}>
                      No strategies found.
                    </td>
                  </tr>
                ) : (
                  rows.map((s) => (
                    <tr key={s.id} className="hover:bg-surface-hover/60">
                      <td className="p-3">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted">#{s.id} · {new Date(s.discoveredAt).toLocaleString()}</div>
                      </td>
                      <td className="p-3">{s.asset}</td>
                      <td className="p-3">{s.timeframe}</td>
                      <td className="p-3">{s.strategyType}</td>
                      <td className="p-3 text-right tabular-nums">{(s.winRate * 100).toFixed(1)}%</td>
                      <td className="p-3 text-right tabular-nums">{s.sharpe.toFixed(2)}</td>
                      <td className="p-3 text-right tabular-nums">{(s.maxDrawdown * 100).toFixed(1)}%</td>
                      <td className="p-3 text-right tabular-nums">
                        {s.premiumMetrics?.totalReturn != null ? (
                          <span className={s.premiumMetrics.totalReturn >= 0 ? "text-green-400" : "text-red-400"}>
                            {s.premiumMetrics.totalReturn >= 0 ? "+" : ""}
                            {(s.premiumMetrics.totalReturn * 100).toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-1 rounded-full text-xs bg-foreground/5 border border-border">
                          {s.status}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-xs">
                        {s.vaultAddress ? (
                          <Link
                            href={`/pool/${s.vaultAddress}`}
                            className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
                          >
                            {s.vaultAddress.slice(0, 10)}…{s.vaultAddress.slice(-6)}
                          </Link>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="p-3 border-t border-border flex items-center justify-between">
            <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Prev
            </button>
            <div className="text-xs text-muted tabular-nums">Page {page}</div>
            <button
              className="btn-ghost"
              disabled={Boolean(data && page * limit >= data.total)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

