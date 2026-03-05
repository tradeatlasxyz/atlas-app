"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Nav } from "@/components/nav";
import { CuratedVaultCard } from "@/components/CuratedVaultCard";
import Link from "next/link";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

type SortOption = "aiScore" | "tvl" | "return" | "sharpe";
type RiskFilter = "all" | "low" | "medium" | "high" | "degen";

type PoolStats = {
  address: string;
  name: string;
  symbol: string;
  tvl: number;
  returns24h: number;
  returns1w: number;
  returns1m: number;
  riskScore: number;
  aiScore?: number;
  network: number;
};

export default function CuratedVaultsPage() {
  const [sortBy, setSortBy] = useState<SortOption>("aiScore");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["curatedPools"],
    queryFn: async (): Promise<{ pools: PoolStats[] }> => {
      const res = await fetch(`/api/pools?limit=50&offset=0&network=${DEFAULT_CHAIN_ID}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load pools");
      return res.json();
    },
  });

  const filteredAndSortedVaults = useMemo(() => {
    let vaults = [...(data?.pools ?? [])];

    // Filter by risk score buckets (approximate)
    if (riskFilter !== "all") {
      vaults = vaults.filter((v) => {
        if (riskFilter === "low") return v.riskScore <= 33;
        if (riskFilter === "medium") return v.riskScore > 33 && v.riskScore <= 66;
        return v.riskScore > 66;
      });
    }

    switch (sortBy) {
      case "aiScore":
        vaults.sort((a, b) => (b.aiScore ?? 0) - (a.aiScore ?? 0));
        break;
      case "tvl":
        vaults.sort((a, b) => b.tvl - a.tvl);
        break;
      case "return":
        vaults.sort((a, b) => b.returns1m - a.returns1m);
        break;
      case "sharpe":
        // No sharpe on pool list; fall back to aiScore
        vaults.sort((a, b) => (b.aiScore ?? 0) - (a.aiScore ?? 0));
        break;
    }

    return vaults;
  }, [data?.pools, sortBy, riskFilter]);

  const totalTvl = useMemo(() => (data?.pools ?? []).reduce((acc, v) => acc + (v.tvl || 0), 0), [data?.pools]);
  const avgAiScore = useMemo(() => {
    const pools = data?.pools ?? [];
    if (!pools.length) return 0;
    return Math.round(pools.reduce((acc, v) => acc + (v.aiScore ?? 0), 0) / pools.length);
  }, [data?.pools]);

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      {/* Hero */}
      <section className="py-12 md:py-20 relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent2/20 rounded-full blur-3xl" />
        </div>

        <div className="max-w-7xl mx-auto px-4 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-accent/20 to-accent2/20 border border-accent/30 mb-6">
              <span className="text-2xl">🏆</span>
              <span className="text-sm font-bold text-accent">GOD MODE VAULTS</span>
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-light tracking-tight leading-[0.95] mb-6">
              The Best AI-Discovered{" "}
              <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">
                Trading Strategies
              </span>
            </h1>
            <p className="text-lg text-muted">
              These vaults represent the top performers from thousands of AI-generated and tested strategies. 
              Rigorously curated. Battle-tested. Ready for deployment.
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            <div className="card p-4 text-center">
              <p className="text-3xl md:text-4xl font-display font-light tracking-tight text-accent">{data?.pools?.length ?? 0}</p>
              <p className="text-sm text-muted mt-2">Top Vaults</p>
            </div>
            <div className="card p-4 text-center">
              <p className="text-3xl md:text-4xl font-display font-light tracking-tight text-accent">
                ${(totalTvl / 1000).toFixed(0)}K
              </p>
              <p className="text-sm text-muted mt-2">Total TVL</p>
            </div>
            <div className="card p-4 text-center">
              <p className="text-3xl md:text-4xl font-display font-light tracking-tight text-accent">{avgAiScore}/100</p>
              <p className="text-sm text-muted mt-2">Avg AI Score</p>
            </div>
            <div className="card p-4 text-center">
              <p className="text-3xl md:text-4xl font-display font-light tracking-tight text-accent">Live</p>
              <p className="text-sm text-muted mt-2">On-chain data</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="py-8 border-y border-border bg-background-secondary">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Risk Filter */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted">Risk:</span>
              <div className="flex flex-wrap gap-2">
                {(["all", "low", "medium", "high", "degen"] as const).map((risk) => (
                  <button
                    key={risk}
                    onClick={() => setRiskFilter(risk)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      riskFilter === risk
                        ? "bg-accent text-background"
                        : "bg-background border border-border hover:border-accent/50"
                    }`}
                  >
                    {risk === "all" ? "All" : risk.charAt(0).toUpperCase() + risk.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Sort */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-accent"
              >
                <option value="aiScore">AI Score</option>
                <option value="tvl">TVL</option>
                <option value="return">Live Return</option>
                <option value="sharpe">Sharpe Ratio</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Vaults Grid */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4">
          {isLoading && <div className="text-sm text-muted">Loading vaults…</div>}
          {isError && <div className="text-sm text-amber-400">Unable to load vaults right now.</div>}
          {filteredAndSortedVaults.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAndSortedVaults.map((vault) => (
                <CuratedVaultCard key={vault.address} vault={vault} />
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-muted">No vaults match your filters.</p>
              <button
                onClick={() => setRiskFilter("all")}
                className="mt-4 text-accent hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-background-secondary">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-display font-light tracking-tight mb-4">
            Think you can do better?
          </h2>
          <p className="text-muted mb-8 max-w-xl mx-auto">
            Generate your own AI-evolved strategies in the Lab and see if they pass our curation thresholds.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/lab" className="btn-primary px-8 py-4 rounded-full font-semibold">
              Enter the Lab
            </Link>
            <Link href="/explore" className="btn-ghost px-8 py-4 rounded-full font-semibold">
              View All Vaults
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
          <p>Past performance is not indicative of future results. All investments carry risk.</p>
        </div>
      </footer>
    </div>
  );
}
