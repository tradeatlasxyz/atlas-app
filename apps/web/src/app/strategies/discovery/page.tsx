"use client";

import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Nav } from "@/components/nav";
import { StrategyDiscoveryCard } from "@/components/StrategyDiscoveryCard";
import { StrategyDiscoveryFilters, type DiscoveryFilters } from "@/components/StrategyDiscoveryFilters";
import { fetchStrategyDiscoveries } from "@/lib/strategy-discovery";

export default function StrategyDiscoveryPage() {
  const pageSize = 6;

  const [filters, setFilters] = useState<DiscoveryFilters>({
    asset: "all",
    timeframe: "all",
    strategyType: "all",
    status: "all",
    curation: "all",
    featuredOnly: false,
    sort: "latest",
  });
  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["strategyDiscoveries", filters],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchStrategyDiscoveries({
        page: pageParam,
        limit: pageSize,
        asset: filters.asset !== "all" ? filters.asset : undefined,
        strategyType: filters.strategyType !== "all" ? filters.strategyType : undefined,
        timeframe: filters.timeframe !== "all" ? filters.timeframe : undefined,
        status: filters.status !== "all" ? filters.status : undefined,
        passedCuration:
          filters.curation === "all" ? undefined : filters.curation === "passed",
        featured: filters.featuredOnly ? true : undefined,
        sort: filters.sort,
      }),
    getNextPageParam: (lastPage) => {
      if (lastPage.page * lastPage.limit >= lastPage.total) return undefined;
      return lastPage.page + 1;
    },
  });

  const strategies = useMemo(() => {
    return data?.pages.flatMap((page) => page.strategies) ?? [];
  }, [data]);

  const featured = useMemo(() => {
    if (filters.featuredOnly) return [];
    return strategies.filter((strategy) => strategy.featured);
  }, [strategies, filters.featuredOnly]);

  const visible = useMemo(() => {
    if (filters.featuredOnly) return strategies;
    return strategies.filter((strategy) => !strategy.featured);
  }, [strategies, filters.featuredOnly]);

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 space-y-6">
          {/* Header — centered to match wireframe */}
          <div className="text-center max-w-2xl mx-auto">
            <h1 className="text-3xl md:text-4xl font-display font-light tracking-tight">
              Atlas Vaults
            </h1>
            <p className="text-muted mt-2 text-sm">
              Explore newly discovered strategies in real time. Promote
              the best performers to live vaults with one click.
            </p>
          </div>

          {/* Filters — horizontal pills */}
          <StrategyDiscoveryFilters filters={filters} onChange={setFilters} />

          {/* Featured section */}
          {!filters.featuredOnly && featured.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-medium tracking-tight">Featured Picks</h2>
                <span className="text-xs text-muted">Curated highlights</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {featured.slice(0, 3).map((strategy, i) => (
                  <StrategyDiscoveryCard key={strategy.id} strategy={strategy} index={i} />
                ))}
              </div>
            </div>
          )}

          {/* Loading / Error / Empty states */}
          {isLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          )}

          {isError && (
            <div className="text-sm text-amber-400">
              Unable to load strategy discoveries.{" "}
              <span className="text-muted">
                {(error as Error)?.message ? String((error as Error).message) : "Check upstream API configuration."}
              </span>
            </div>
          )}

          {!isLoading && strategies.length === 0 && (
            <div className="text-sm text-muted text-center py-12">No strategies match your filters.</div>
          )}

          {/* Strategy Cards — 3-column grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {visible.map((strategy, i) => (
              <StrategyDiscoveryCard key={strategy.id} strategy={strategy} index={i} />
            ))}
          </div>

          {/* Load More */}
          {hasNextPage && (
            <div className="flex justify-center">
              <button
                className="btn-ghost touch-target min-h-[44px] px-5 py-2 rounded-lg text-sm font-semibold"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? "Loading…" : "Load More"}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/* Skeleton loading card matching the wireframe card layout */
function SkeletonCard() {
  return (
    <div className="border border-border rounded-xl overflow-hidden animate-pulse">
      <div className="aspect-[5/3] bg-surface" />
      <div className="p-4 space-y-3">
        <div className="h-5 bg-surface rounded w-2/3" />
        <div className="h-6 bg-surface rounded w-1/3" />
        <div className="grid grid-cols-3 gap-2">
          <div className="h-4 bg-surface rounded" />
          <div className="h-4 bg-surface rounded" />
          <div className="h-4 bg-surface rounded" />
        </div>
        <div className="h-9 bg-surface rounded-lg" />
      </div>
    </div>
  );
}
