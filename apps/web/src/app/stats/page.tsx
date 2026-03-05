"use client";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { fetchProtocolStats } from "@/lib/metrics";
import { StatCard } from "@/components/stats";
import { Nav } from "@/components/nav";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

const NETWORK_STORAGE_KEY = "atlas-selected-network";

export default function StatsPage() {
  const [network, setNetwork] = useState(DEFAULT_CHAIN_ID.toString());

  // Load network from localStorage on mount (syncs with Nav component)
  useEffect(() => {
    const stored = localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored) {
      setNetwork(stored);
    }

    // Listen for network changes from Nav component (same tab)
    const handleNetworkChange = (e: CustomEvent<{ network: string }>) => {
      setNetwork(e.detail.network);
    };

    // Listen for storage changes (when network is changed in another tab)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === NETWORK_STORAGE_KEY && e.newValue) {
        setNetwork(e.newValue);
      }
    };

    window.addEventListener("network-changed", handleNetworkChange as EventListener);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("network-changed", handleNetworkChange as EventListener);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const { data: stats, isLoading } = useQuery({
    queryKey: ["protocolStats", network],
    queryFn: () => fetchProtocolStats(network),
  });

  const statsMeta = stats?.meta;
  const hasCoverageCounts = statsMeta?.totalPools !== undefined && statsMeta?.processedPools !== undefined;
  const coverageNote =
    hasCoverageCounts
      ? `${statsMeta.processedPools}/${statsMeta.totalPools} vaults sampled`
      : null;

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        <header className="flex flex-col gap-2">
          <div className="text-sm text-muted">Protocol Statistics</div>
          <h1 className="text-3xl md:text-4xl font-display font-light tracking-tight">Protocol Overview</h1>
          <p className="text-muted mt-1">Total value locked, vaults, managers, and fees across all networks.</p>
        </header>

        {isLoading ? (
          <div className="text-muted text-sm">Loading stats...</div>
        ) : stats ? (
          <>
            {statsMeta?.isPartialSample ? (
              <div className="card p-3 text-sm" style={{ background: "#f5f3ff", borderColor: "#c4b5fd", color: "#4c1d95" }}>
                Totals are sampled from a subset of vaults for response speed ({coverageNote}).
              </div>
            ) : null}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <StatCard
                label="Total TVL"
                value={`$${stats.totalTvl.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              />
              <StatCard label="Total Vaults" value={stats.vaultCount.toString()} />
              <StatCard label="Active Managers" value={stats.managerCount.toString()} />
              <StatCard
                label="Total Fees"
                value={stats.totalFees > 0 ? `$${stats.totalFees.toLocaleString()}` : "N/A"}
              />
            </div>

            <div className="card p-5">
              <h2 className="text-lg font-display font-medium tracking-tight mb-4">Per-Network Breakdown</h2>
              <table className="w-full text-sm">
                <thead className="text-muted border-b border-border">
                  <tr>
                    <th className="text-left py-2">Network</th>
                    <th className="text-left py-2">TVL</th>
                    <th className="text-left py-2">Vaults</th>
                    <th className="text-left py-2">Managers</th>
                    <th className="text-left py-2">Fees</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {stats.networks.map((network, idx) => (
                    <tr key={idx}>
                      <td className="py-2 font-semibold">{network.network}</td>
                      <td className="py-2">${network.tvl.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                      <td className="py-2">{network.vaults}</td>
                      <td className="py-2">{network.managers}</td>
                      <td className="py-2">{network.fees > 0 ? `$${network.fees.toLocaleString()}` : "N/A"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="text-amber-400 text-sm">Failed to load stats</div>
        )}
      </div>
    </div>
  );
}
