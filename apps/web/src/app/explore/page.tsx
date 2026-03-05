"use client";

import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPools, fetchManagedPools, filterHiddenVaults, PoolMeta } from "@/lib/pools";
import { Nav } from "@/components/nav";
import { DEFAULT_CHAIN_ID } from "@/config/networks";
import { ExploreVaultCard } from "@/components/ExploreVaultCard";
import { CreateVaultModal } from "@/components/CreateVaultModal";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

type SortOption = "tvl" | "returns1m" | "aiScore";

export default function ExplorePage() {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("aiScore");
  const [networkFilter, setNetworkFilter] = useState(DEFAULT_CHAIN_ID.toString());
  const [isCreateVaultOpen, setIsCreateVaultOpen] = useState(false);

  const { address, isConnectedStrict, isConnectionPending } = useWalletConnectionState();
  const { openWalletModal } = useWalletConnectAction();

  // Sync network filter with nav selector
  useEffect(() => {
    const NETWORK_STORAGE_KEY = "atlas-selected-network";
    const stored = localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored) setNetworkFilter(stored);

    const handleNetworkChange = (e: CustomEvent<{ network: string }>) => {
      setNetworkFilter(e.detail.network);
    };
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === NETWORK_STORAGE_KEY && e.newValue) setNetworkFilter(e.newValue);
    };

    window.addEventListener("network-changed", handleNetworkChange as EventListener);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("network-changed", handleNetworkChange as EventListener);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // Fetch ALL vaults for the selected network
  const { data: poolsResponse, isLoading } = useQuery({
    queryKey: ["pools", networkFilter],
    queryFn: () => fetchPools(networkFilter, { limit: 50, offset: 0 }),
  });
  const pools = useMemo(() => poolsResponse?.pools ?? [], [poolsResponse?.pools]);

  // Fetch user's managed vaults (only to mark which ones are "mine")
  const { data: managedPoolsResponse } = useQuery({
    queryKey: ["managedPools", address, networkFilter],
    queryFn: () => fetchManagedPools(address!, networkFilter),
    enabled: isConnectedStrict && !!address,
  });
  const managedAddrs = useMemo(
    () => new Set((managedPoolsResponse?.pools ?? []).map((p: PoolMeta) => p.address.toLowerCase())),
    [managedPoolsResponse?.pools],
  );

  // Merge: use pools from fetchPools as the base, then add any managed pools
  // that aren't already in the list (managed-only vaults the API might not return)
  const allPools = useMemo(() => {
    const poolAddrs = new Set(pools.map((p: PoolMeta) => p.address.toLowerCase()));
    const managedOnly = (managedPoolsResponse?.pools ?? []).filter(
      (p: PoolMeta) => !poolAddrs.has(p.address.toLowerCase()),
    );
    return filterHiddenVaults([...pools, ...managedOnly]);
  }, [pools, managedPoolsResponse?.pools]);

  const filteredAndSortedPools = useMemo(() => {
    let filtered = allPools;

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(
        (p: PoolMeta) =>
          p.name?.toLowerCase().includes(searchLower) ||
          p.symbol?.toLowerCase().includes(searchLower) ||
          p.address?.toLowerCase().includes(searchLower),
      );
    }

    // Sort
    const sorted = [...filtered].sort((a: PoolMeta, b: PoolMeta) => {
      if (sortBy === "tvl") return (b.tvl || 0) - (a.tvl || 0);
      if (sortBy === "returns1m") return (b.returns1m || 0) - (a.returns1m || 0);
      return (b.aiScore || 0) - (a.aiScore || 0);
    });

    return sorted;
  }, [allPools, search, sortBy]);

  const topVaults = filteredAndSortedPools.slice(0, 3);
  const restVaults = filteredAndSortedPools.slice(3);

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 space-y-8">
          {/* Banner GIF */}
          <div className="max-w-[1400px] w-full mx-auto px-4 md:px-12">
            <div className="w-full overflow-hidden rounded-xl">
              <img
                src="/brand/atlas/landing/header-animation.gif"
                alt=""
                className="illustration-tint"
                style={{
                  width: "100%",
                  height: "auto",
                  display: "block",
                }}
              />
            </div>
          </div>

          {/* Header — centered */}
          <div className="text-center max-w-2xl mx-auto">
            <h1 className="text-4xl md:text-5xl font-display font-light tracking-tight">
              Atlas Vaults
            </h1>
            <p className="text-muted mt-3 text-sm leading-relaxed">
              Explore newly discovered strategies in real time. Promote the best performers to live vaults with one click.
            </p>
            <button
              onClick={() => {
                if (!isConnectedStrict) {
                  void openWalletModal();
                  return;
                }
                setIsCreateVaultOpen(true);
              }}
              className="mt-5 inline-flex items-center gap-2 btn-primary px-6 py-2.5 rounded-full text-sm font-semibold"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {isConnectedStrict ? "Create Vault" : isConnectionPending ? "Connecting Wallet..." : "Connect Wallet to Create"}
            </button>
          </div>

          {/* Search + Sort row — centered */}
          <div className="flex flex-col items-center gap-4">
            <input
              type="text"
              placeholder="Search vaults..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-surface rounded-full px-4 py-2 text-sm w-full max-w-xs border border-border focus:outline-none focus:border-accent"
            />
            <div className="flex gap-3">
              {(["aiScore", "tvl", "returns1m"] as SortOption[]).map((metric) => (
                <button
                  key={metric}
                  onClick={() => setSortBy(metric)}
                  className={`text-sm font-medium transition-colors ${sortBy === metric ? "text-foreground" : "text-muted hover:text-foreground"
                    }`}
                >
                  {metric === "aiScore" && "AI Score"}
                  {metric === "tvl" && "Most TVL"}
                  {metric === "returns1m" && "Top Return"}
                </button>
              ))}
            </div>
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          )}

          {/* Empty state */}
          {!isLoading && filteredAndSortedPools.length === 0 && (
            <div className="text-sm text-muted text-center py-12">No vaults found.</div>
          )}

          {/* Top Vaults — featured row */}
          {topVaults.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
              {topVaults.map((pool: PoolMeta, idx: number) => (
                <ExploreVaultCard
                  key={pool.address}
                  pool={pool}
                  rank={idx + 1}
                  featured={idx === 0}
                  isOwned={managedAddrs.has(pool.address.toLowerCase())}
                />
              ))}
            </div>
          )}

          {/* Rest of vaults */}
          {restVaults.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
              {restVaults.map((pool: PoolMeta, idx: number) => (
                <ExploreVaultCard
                  key={pool.address}
                  pool={pool}
                  rank={idx + 4}
                  isOwned={managedAddrs.has(pool.address.toLowerCase())}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Create Vault Modal */}
      <CreateVaultModal
        isOpen={isCreateVaultOpen}
        onClose={() => setIsCreateVaultOpen(false)}
        selectedNetwork={Number(networkFilter)}
      />
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="border border-border rounded-xl overflow-hidden animate-pulse">
      <div className="aspect-[5/3] bg-accent/20" />
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="h-4 bg-surface rounded" />
          <div className="h-4 bg-surface rounded" />
          <div className="h-4 bg-surface rounded" />
        </div>
        <div className="flex gap-2">
          <div className="h-5 w-24 bg-surface rounded-full" />
          <div className="h-5 w-32 bg-surface rounded-full" />
        </div>
        <div className="h-10 bg-surface rounded-lg" />
      </div>
    </div>
  );
}
