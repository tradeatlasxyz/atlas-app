"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { motion } from "framer-motion";
import { Nav } from "@/components/nav";

import { fetchPools, PoolMeta } from "@/lib/pools";
import { chainName } from "@/lib/chains";
import { formatReturns } from "@/lib/returns";
import { DEFAULT_CHAIN_ID } from "@/config/networks";
import { useMotionSafe } from "@/lib/motion";

type TimeFilter = "24h" | "7d" | "30d" | "all";
type MetricSort = "return" | "tvl" | "aiScore" | "risk";

const TIME_OPTIONS: { value: TimeFilter; label: string }[] = [
  { value: "24h", label: "24H" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "all", label: "All Time" },
];

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const getReturnValue = (pool: PoolMeta, filter: TimeFilter) => {
  if (filter === "24h") return pool.returns24h || 0;
  if (filter === "7d") return pool.returns1w || 0;
  if (filter === "30d") return pool.returns1m || 0;
  return pool.returns1m || 0;
};

function TimeDropdown({ value, onChange }: { value: TimeFilter; onChange: (v: TimeFilter) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="touch-target inline-flex items-center gap-2 min-h-[36px] px-4 py-1.5 rounded-full text-sm font-medium transition-colors"
        style={{ background: "#1c1c1c", color: "#fff", border: "1px solid #1c1c1c" }}
      >
        {TIME_OPTIONS.find((o) => o.value === value)?.label || "Time"}
        <svg
          width="8"
          height="5"
          viewBox="0 0 10 6"
          fill="none"
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className="absolute top-full left-0 mt-1.5 z-20 rounded-xl shadow-lg py-1 min-w-[120px]"
            style={{ background: "#fff", border: "1px solid #d0d0d0" }}
          >
            {TIME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className="touch-target block w-full text-left px-4 py-2 text-sm transition-colors"
                style={{
                  fontFamily: "var(--font-secondary, Inter, sans-serif)",
                  background: value === opt.value ? "#1c1c1c" : "transparent",
                  color: value === opt.value ? "#fff" : "#1c1c1c",
                  fontWeight: value === opt.value ? 600 : 400,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function formatTvl(tvl?: number) {
  if (tvl === undefined || tvl === null) return "$0";
  if (tvl >= 1_000_000) return `$${(tvl / 1_000_000).toFixed(2)}M`;
  if (tvl >= 1_000) return `$${(tvl / 1_000).toFixed(1)}K`;
  return `$${tvl.toFixed(0)}`;
}

const font = "var(--font-secondary, Inter, sans-serif)";
const borderColor = "#1c1c1c";
const LIST_COLUMNS = "104px minmax(180px,1fr) 90px 80px 70px 120px";
const LIST_MIN_WIDTH = 644;

/* ── Light vault card matching scratch/Atlas design ── */
function LeaderboardCard({
  pool,
  rank,
  timeFilter,
  networkFilter,
  index,
}: {
  pool: PoolMeta;
  rank: number;
  timeFilter: TimeFilter;
  networkFilter: string;
  index: number;
}) {
  const chainId = pool.network || Number(networkFilter) || DEFAULT_CHAIN_ID;
  const returnVal = getReturnValue(pool, timeFilter);
  const returnStr = formatReturns(returnVal);
  const { motionSafe } = useMotionSafe();
  const truncatedAddr = pool.address
    ? `0x${pool.address.slice(2, 9)}`
    : "0x—";

  return (
    <motion.div
      {...motionSafe({
        initial: { opacity: 0, y: 30 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true },
        transition: { duration: 0.6, delay: index * 0.08, ease: EASE },
        whileHover: { y: -4, transition: { duration: 0.25 } },
      })}
    >
      <Link
        href={`/pool/${pool.address}?network=${chainId}`}
        className="block rounded-2xl p-4 cursor-pointer transition-shadow hover:shadow-lg"
        style={{
          border: `1px solid ${borderColor}`,
          background: "var(--background, #fff)",
        }}
      >
        <div className="flex gap-4">
          {/* Pixel icon */}
          <div
            className="flex-shrink-0 rounded-xl overflow-hidden"
            style={{
              width: "56px",
              height: "56px",
              backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
              backgroundSize: "cover",
              backgroundPosition: "center",
              imageRendering: "pixelated",
              border: `1px solid ${borderColor}`,
            }}
          />

          {/* Right content */}
          <div className="flex-1 min-w-0">
            {/* Name + address */}
            <h3
              className="truncate"
              style={{
                fontFamily: font,
                fontSize: "17px",
                fontWeight: 600,
                color: "var(--foreground, #1c1c1c)",
                lineHeight: 1.2,
              }}
            >
              {pool.name}
            </h3>
            <p
              className="truncate"
              style={{
                fontFamily: font,
                fontSize: "12px",
                color: "var(--foreground, #1c1c1c)",
                opacity: 0.45,
                marginTop: "2px",
              }}
            >
              {truncatedAddr}
            </p>
          </div>
        </div>

        {/* Metrics row */}
        <div className="flex items-end justify-between mt-3 pt-3" style={{ borderTop: "1px solid color-mix(in srgb, var(--foreground) 8%, transparent)" }}>
          {[
            { value: returnStr, label: "Return", isReturn: true },
            { value: formatTvl(pool.tvl), label: "TVL" },
            { value: pool.riskScore ? `${pool.riskScore}/100` : "—", label: "Risk" },
          ].map((metric) => (
            <div key={metric.label} className="text-center flex-1">
              <div
                style={{
                  fontFamily: font,
                  fontSize: "18px",
                  fontWeight: 600,
                  color: metric.isReturn
                    ? returnVal >= 0
                      ? "#10b981"
                      : "#ef4444"
                    : "var(--foreground, #1c1c1c)",
                  lineHeight: 1.2,
                }}
              >
                {metric.value}
              </div>
              <div
                style={{
                  fontFamily: font,
                  fontSize: "11px",
                  color: "var(--foreground, #1c1c1c)",
                  opacity: 0.5,
                  marginTop: "2px",
                }}
              >
                {metric.label}
              </div>
            </div>
          ))}
        </div>
      </Link>
    </motion.div>
  );
}

/* ── Table header for list rows ── */
function LeaderboardListHeader() {
  return (
    <div
      className="grid items-center px-5 py-3 mb-2"
      style={{
        gridTemplateColumns: LIST_COLUMNS,
        fontFamily: font,
        fontSize: "11px",
        fontWeight: 600,
        color: "#1c1c1c",
        opacity: 0.5,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
      }}
    >
      <div className="whitespace-nowrap"># Rating</div>
      <div className="whitespace-nowrap">Vault</div>
      <div className="text-right whitespace-nowrap">Return</div>
      <div className="text-right whitespace-nowrap">TVL</div>
      <div className="text-right whitespace-nowrap">Risk</div>
      <div />
    </div>
  );
}

/* ── List row — light design, flex-based for reliable alignment ── */
function LeaderboardRow({
  pool,
  rank,
  timeFilter,
  networkFilter,
  index,
}: {
  pool: PoolMeta;
  rank: number;
  timeFilter: TimeFilter;
  networkFilter: string;
  index: number;
}) {
  const chainId = pool.network || Number(networkFilter) || DEFAULT_CHAIN_ID;
  const returnVal = getReturnValue(pool, timeFilter);
  const riskLabel = pool.riskScore !== undefined ? `${pool.riskScore}/100` : "—";
  const { motionSafe } = useMotionSafe();
  const chain = chainName(chainId) || "Arbitrum";

  return (
    <motion.div
      {...motionSafe({
        initial: { opacity: 0, x: -20 },
        whileInView: { opacity: 1, x: 0 },
        viewport: { once: true },
        transition: { duration: 0.5, delay: index * 0.05, ease: EASE },
      })}
    >
      <Link
        href={`/pool/${pool.address}?network=${chainId}`}
        className="grid items-center rounded-2xl px-5 py-4 mb-3 transition-all hover:scale-[1.005]"
        style={{ background: "#eaeaea", border: `1px solid ${borderColor}`, gridTemplateColumns: LIST_COLUMNS }}
      >
        <div className="flex items-center gap-3">
          {/* Rank */}
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: "#1c1c1c", color: "#fff", fontFamily: font, fontSize: "14px", fontWeight: 700 }}
          >
            {rank}
          </div>

          {/* Vault icon */}
          <div
            className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0"
            style={{
              backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
              backgroundSize: "cover",
              backgroundPosition: "center",
              imageRendering: "pixelated",
              border: `1px solid ${borderColor}`,
            }}
          />
        </div>

        {/* Name — takes remaining space */}
        <div className="min-w-0">
          <div style={{ fontFamily: font, fontSize: "15px", fontWeight: 600, color: "#1c1c1c" }} className="truncate">
            {pool.name}
          </div>
          <div style={{ fontFamily: font, fontSize: "12px", color: "#1c1c1c", opacity: 0.6 }}>
            {pool.symbol} · {chain}
          </div>
        </div>

        {/* Return */}
        <div
          className="text-right flex-shrink-0"
          style={{ fontFamily: font, fontSize: "15px", fontWeight: 600, color: returnVal >= 0 ? "#10b981" : "#ef4444" }}
        >
          {formatReturns(returnVal)}
        </div>

        {/* TVL */}
        <div
          className="text-right flex-shrink-0"
          style={{ fontFamily: font, fontSize: "15px", fontWeight: 600, color: "#1c1c1c" }}
        >
          {formatTvl(pool.tvl)}
        </div>

        {/* Risk */}
        <div
          className="text-right flex-shrink-0"
          style={{ fontFamily: font, fontSize: "15px", fontWeight: 600, color: "#1c1c1c" }}
        >
          {pool.riskScore ? `${pool.riskScore}/100` : "—"}
        </div>

        {/* View button */}
        <div className="pl-3 flex-shrink-0">
          <svg className="w-5 h-5" style={{ color: "#1c1c1c", opacity: 0.4 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </Link>
    </motion.div>
  );
}

export default function LeaderboardPage() {
  const { motionSafe } = useMotionSafe();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("30d");
  const [sortBy, setSortBy] = useState<MetricSort>("return");
  const [networkFilter, setNetworkFilter] = useState(DEFAULT_CHAIN_ID.toString());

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

  const {
    data: poolsResponse,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["leaderboardPools", timeFilter, networkFilter],
    queryFn: () => fetchPools(networkFilter, { limit: 100, offset: 0 }),
    retry: 1,
  });
  const pools = useMemo(() => poolsResponse?.pools ?? [], [poolsResponse?.pools]);

  const sortedPools = useMemo(() => {
    const sorted = [...pools].sort((a, b) => {
      if (sortBy === "tvl") return (b.tvl || 0) - (a.tvl || 0);
      if (sortBy === "aiScore") return (b.aiScore || 0) - (a.aiScore || 0);
      if (sortBy === "risk") return (a.riskScore || 0) - (b.riskScore || 0);
      return getReturnValue(b, timeFilter) - getReturnValue(a, timeFilter);
    });
    return sorted;
  }, [pools, sortBy, timeFilter]);

  const topThree = sortedPools.slice(0, 3);
  const rest = sortedPools.slice(3);

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "var(--background)" }}>

      <div className="relative z-50 max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      <div className="relative z-10 max-w-7xl mx-auto px-4 py-8 space-y-10">
        {/* Header */}
        <motion.div
          {...motionSafe({
            initial: { opacity: 0, y: 30 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.8, ease: EASE },
          })}
          className="text-center max-w-2xl mx-auto"
        >
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(36px, 5vw, 56px)",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: "var(--foreground)",
            }}
          >
            Leaderboard
          </h1>
          <p style={{ fontFamily: font, fontSize: "15px", color: "#666", marginTop: "0.75rem" }}>
            Ranked by live performance and AI reliability scoring.
          </p>
        </motion.div>

        {/* Filters & Sort */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap gap-2 items-center justify-center">
            <TimeDropdown value={timeFilter} onChange={setTimeFilter} />
            {(["return", "tvl", "aiScore", "risk"] as MetricSort[]).map((metric) => (
              <button
                key={metric}
                onClick={() => setSortBy(metric)}
                className="touch-target min-h-[36px] px-4 py-1.5 rounded-full text-sm font-medium transition-colors"
                style={{
                  background: sortBy === metric ? borderColor : "transparent",
                  color: sortBy === metric ? "#fff" : "#666",
                  fontFamily: font,
                  border: sortBy === metric ? `1px solid ${borderColor}` : "1px solid #ccc",
                }}
              >
                {metric === "return" && "Top Return"}
                {metric === "tvl" && "Most TVL"}
                {metric === "aiScore" && "AI Score"}
                {metric === "risk" && "Lowest Risk"}
              </button>
            ))}
          </div>
          <p style={{ fontFamily: font, fontSize: "13px", color: "#999", textAlign: "center" }}>
            Timeframe: ({TIME_OPTIONS.find((o) => o.value === timeFilter)?.label || "30D"})
          </p>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-3xl overflow-hidden animate-pulse"
                style={{ background: "#eaeaea", border: `1px solid ${borderColor}`, padding: "24px" }}
              >
                <div className="rounded-2xl mb-4" style={{ height: "140px", background: "#d5d5d5" }} />
                <div className="h-5 rounded w-2/3 mb-3" style={{ background: "#d5d5d5" }} />
                <div className="h-12 rounded-2xl" style={{ background: "#d5d5d5" }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <div style={{ fontFamily: font, fontSize: "18px", fontWeight: 600, color: "#1c1c1c" }}>
              Unable to load leaderboard
            </div>
            <div style={{ fontFamily: font, fontSize: "14px", color: "#666", marginTop: "8px" }}>
              {error instanceof Error ? error.message : "An error occurred while fetching vault data"}
            </div>
          </div>
        ) : pools.length === 0 ? (
          <div className="text-center py-12">
            <div style={{ fontFamily: font, fontSize: "18px", fontWeight: 600, color: "#1c1c1c" }}>No vaults found</div>
            <div style={{ fontFamily: font, fontSize: "14px", color: "#666", marginTop: "8px" }}>
              No vaults are available on {chainName(Number(networkFilter) || DEFAULT_CHAIN_ID)} at this time.
            </div>
          </div>
        ) : (
          <>
            {/* Top 3 Cards */}
            {topThree.length > 0 && (
              <section
                className="flex gap-5 overflow-x-auto pb-4 md:grid md:grid-cols-3 md:overflow-visible md:pb-0"
                style={{ scrollSnapType: "x mandatory", scrollbarWidth: "none", msOverflowStyle: "none" }}
              >
                <style jsx>{`section::-webkit-scrollbar { display: none; }`}</style>
                {topThree.map((pool, idx) => (
                  <div
                    key={pool.address}
                    className="flex-shrink-0 w-[85vw] sm:w-[320px] md:w-auto"
                    style={{ scrollSnapAlign: "center" }}
                  >
                    <LeaderboardCard
                      pool={pool}
                      rank={idx + 1}
                      timeFilter={timeFilter}
                      networkFilter={networkFilter}
                      index={idx}
                    />
                  </div>
                ))}
              </section>
            )}

            {/* Rest as list rows */}
            {rest.length > 0 && (
              <section className="overflow-x-auto">
                <div style={{ minWidth: LIST_MIN_WIDTH }}>
                  <LeaderboardListHeader />
                  {rest.map((pool, idx) => (
                    <LeaderboardRow
                      key={pool.address}
                      pool={pool}
                      rank={idx + 4}
                      timeFilter={timeFilter}
                      networkFilter={networkFilter}
                      index={idx}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
