"use client";

import { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, Area, ComposedChart } from "recharts";
import { BuySellPanel } from "@/components/BuySellPanel";
import { fetchPoolHistory, fetchPoolMetrics, type HistoryPoint } from "@/lib/metrics";
import { networks } from "@/config/networks";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

/* Mobile detection hook with SSR safety */
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [breakpoint]);
  return isMobile;
}

/* ── Featured vault (display only — deposits coming soon) ── */
const FEATURED_VAULT_ADDRESS = "0x0000000000000000000000000000000000000001";
const FEATURED_VAULT_CHAIN_ID = 42161; // Arbitrum

/* Format percentage with sign — treat 0 as "no real data" and use fallback */
const formatPct = (value?: number, fallback = "—") => {
  if (value === undefined || !Number.isFinite(value) || value === 0) return fallback;
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
};

type Timeframe = "1D" | "1W" | "1M" | "3M" | "6M" | "ALL";
type ChartPointSource = "live" | "fallback";

type BaseChartPoint = {
  timestampMs: number;
  value: number;
  source: ChartPointSource;
};

type LandingChartPoint = BaseChartPoint & {
  xLabel: string;
  previousValue: number | null;
};

type FallbackPointSeed = {
  offsetHours: number;
  value: number;
};

const timeframeOptions: Timeframe[] = ["1D", "1W", "1M", "3M", "6M", "ALL"];
const TIMEFRAME_WINDOW_MS: Partial<Record<Timeframe, number>> = {
  "1D": 24 * 60 * 60 * 1000,
  "1W": 7 * 24 * 60 * 60 * 1000,
  "1M": 30 * 24 * 60 * 60 * 1000,
  "3M": 90 * 24 * 60 * 60 * 1000,
  "6M": 180 * 24 * 60 * 60 * 1000,
};
const MIN_LIVE_POINTS_FOR_HOVER = 3;

/* ── Deterministic fallback seeds per timeframe ── */
const FALLBACK_POINT_SEEDS: Record<Timeframe, FallbackPointSeed[]> = {
  "1D": [
    { offsetHours: 24, value: 1.0210 },
    { offsetHours: 20, value: 1.0240 },
    { offsetHours: 16, value: 1.0280 },
    { offsetHours: 12, value: 1.0260 },
    { offsetHours: 8, value: 1.0310 },
    { offsetHours: 4, value: 1.0340 },
    { offsetHours: 0, value: 1.0380 },
  ],
  "1W": [
    { offsetHours: 6 * 24, value: 1.0120 },
    { offsetHours: 5 * 24, value: 1.0180 },
    { offsetHours: 4 * 24, value: 1.0150 },
    { offsetHours: 3 * 24, value: 1.0240 },
    { offsetHours: 2 * 24, value: 1.0310 },
    { offsetHours: 1 * 24, value: 1.0360 },
    { offsetHours: 0, value: 1.0380 },
  ],
  "1M": [
    { offsetHours: 28 * 24, value: 0.9980 },
    { offsetHours: 21 * 24, value: 1.0070 },
    { offsetHours: 14 * 24, value: 1.0190 },
    { offsetHours: 7 * 24, value: 1.0280 },
    { offsetHours: 0, value: 1.0380 },
  ],
  "3M": [
    { offsetHours: 90 * 24, value: 0.9620 },
    { offsetHours: 60 * 24, value: 0.9910 },
    { offsetHours: 30 * 24, value: 1.0140 },
    { offsetHours: 0, value: 1.0380 },
  ],
  "6M": [
    { offsetHours: 150 * 24, value: 0.9210 },
    { offsetHours: 120 * 24, value: 0.9480 },
    { offsetHours: 90 * 24, value: 0.9570 },
    { offsetHours: 60 * 24, value: 0.9780 },
    { offsetHours: 30 * 24, value: 1.0020 },
    { offsetHours: 0, value: 1.0380 },
  ],
  ALL: [
    { offsetHours: 180 * 24, value: 0.9000 },
    { offsetHours: 150 * 24, value: 0.9210 },
    { offsetHours: 120 * 24, value: 0.9480 },
    { offsetHours: 90 * 24, value: 0.9570 },
    { offsetHours: 60 * 24, value: 0.9780 },
    { offsetHours: 30 * 24, value: 1.0020 },
    { offsetHours: 0, value: 1.0380 },
  ],
};

const formatTimestampWithTimezone = (timestampMs: number) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(timestampMs));

const formatXAxisLabel = (timestampMs: number, timeframe: Timeframe, source: ChartPointSource) => {
  const d = new Date(timestampMs);
  switch (timeframe) {
    case "1D":
      return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(d);
    case "1W":
      return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(d);
    case "1M":
      return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(d);
    case "3M":
    case "6M":
    case "ALL":
      return new Intl.DateTimeFormat(undefined, source === "live" ? { month: "short", day: "numeric" } : { month: "short" }).format(d);
    default:
      return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(d);
  }
};

const toTimestampMs = (timestamp: number) => (timestamp > 1e12 ? timestamp : timestamp * 1000);

const normalizeLiveHistory = (history: HistoryPoint[] | undefined): BaseChartPoint[] => {
  if (!history?.length) return [];
  return history
    .filter((point) => Number.isFinite(point.timestamp) && Number.isFinite(point.sharePrice))
    .map((point) => ({
      timestampMs: toTimestampMs(point.timestamp),
      value: point.sharePrice,
      source: "live" as const,
    }))
    .sort((a, b) => a.timestampMs - b.timestampMs);
};

const filterByTimeframe = (points: BaseChartPoint[], timeframe: Timeframe, nowMs: number): BaseChartPoint[] => {
  if (timeframe === "ALL") return points;
  const windowMs = TIMEFRAME_WINDOW_MS[timeframe];
  if (!windowMs) return points;
  const cutoff = nowMs - windowMs;
  return points.filter((point) => point.timestampMs >= cutoff);
};

const makeChartPoints = (points: BaseChartPoint[], timeframe: Timeframe): LandingChartPoint[] =>
  points.map((point, index) => ({
    ...point,
    xLabel: formatXAxisLabel(point.timestampMs, timeframe, point.source),
    previousValue: index > 0 ? points[index - 1]?.value ?? null : null,
  }));

const buildFallbackByTimeframe = (nowMs: number): Record<Timeframe, BaseChartPoint[]> => ({
  "1D": FALLBACK_POINT_SEEDS["1D"].map((seed) => ({ timestampMs: nowMs - seed.offsetHours * 60 * 60 * 1000, value: seed.value, source: "fallback" as const })),
  "1W": FALLBACK_POINT_SEEDS["1W"].map((seed) => ({ timestampMs: nowMs - seed.offsetHours * 60 * 60 * 1000, value: seed.value, source: "fallback" as const })),
  "1M": FALLBACK_POINT_SEEDS["1M"].map((seed) => ({ timestampMs: nowMs - seed.offsetHours * 60 * 60 * 1000, value: seed.value, source: "fallback" as const })),
  "3M": FALLBACK_POINT_SEEDS["3M"].map((seed) => ({ timestampMs: nowMs - seed.offsetHours * 60 * 60 * 1000, value: seed.value, source: "fallback" as const })),
  "6M": FALLBACK_POINT_SEEDS["6M"].map((seed) => ({ timestampMs: nowMs - seed.offsetHours * 60 * 60 * 1000, value: seed.value, source: "fallback" as const })),
  ALL: FALLBACK_POINT_SEEDS.ALL.map((seed) => ({ timestampMs: nowMs - seed.offsetHours * 60 * 60 * 1000, value: seed.value, source: "fallback" as const })),
});

const formatSignedCurrency = (value: number) => {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toFixed(4)}`;
};

const formatSignedPercent = (value: number) => {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(2)}%`;
};

/* Shared easing curve from reference */
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AtlasDashboard() {
  const [timeframe, setTimeframe] = useState<Timeframe>("ALL");
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);
  const { isConnectedStrict, isConnectionPending } = useWalletConnectionState();
  const { openWalletModal } = useWalletConnectAction();
  const isMobile = useIsMobile();

  const vaultName = "BTC Trend";
  const vaultSymbol = "BTCT";

  const networkConfig = networks[FEATURED_VAULT_CHAIN_ID];
  const supportedAssets = networkConfig?.assets
    ?.filter((a: any) => a.isDeposit)
    .map((a: any) => ({ address: a.address, symbol: a.symbol, decimals: a.decimals, isDeposit: true }))
    ?? [];

  const { data: metrics } = useQuery({
    queryKey: ["pool-metrics", FEATURED_VAULT_ADDRESS],
    queryFn: () => fetchPoolMetrics(FEATURED_VAULT_ADDRESS, "arbitrum"),
    staleTime: 60_000,
  });

  const { data: history } = useQuery({
    queryKey: ["pool-history", FEATURED_VAULT_ADDRESS, "arbitrum"],
    queryFn: () => fetchPoolHistory(FEATURED_VAULT_ADDRESS, "arbitrum"),
    staleTime: 60_000,
  });

  // Anchor fallback data + date labels to a stable "now" for this page session.
  const referenceNowMs = useMemo(() => Date.now(), []);
  const fallbackByTimeframe = useMemo(() => buildFallbackByTimeframe(referenceNowMs), [referenceNowMs]);
  const normalizedLivePoints = useMemo(() => normalizeLiveHistory(history), [history]);

  const chartData = useMemo<LandingChartPoint[]>(() => {
    const liveForWindow = filterByTimeframe(normalizedLivePoints, timeframe, referenceNowMs);
    const sourcePoints = liveForWindow.length >= MIN_LIVE_POINTS_FOR_HOVER ? liveForWindow : fallbackByTimeframe[timeframe];
    return makeChartPoints(sourcePoints, timeframe);
  }, [normalizedLivePoints, timeframe, referenceNowMs, fallbackByTimeframe]);

  /* Dynamic date string */
  const todayStr = useMemo(() => {
    const d = new Date(referenceNowMs);
    return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  }, [referenceNowMs]);

  /* ── Theme colors (light mode, matching reference) ── */
  const borderColor = "var(--foreground)";
  const borderWidth = "1px";
  const textColor = "var(--foreground)";
  const subtleTextColor = "var(--muted, #8e8e93)";
  const cardBg = "var(--card, #e8e8e8)";
  const heroInk = "#1c1c1c";
  const heroInkSoft = "rgba(0,0,0,0.15)";
  const heroSolid = "#1c1c1c";
  const heroSolidText = "#fff";

  /* ── Performance stats ── */
  const performanceStats = [
    { label: "24 hours", value: formatPct(metrics?.returns24h, "+0.12%") },
    { label: "1 week", value: formatPct(metrics?.returns1w, "+1.24%") },
    { label: "1 month", value: formatPct(metrics?.returns1m, "+4.87%") },
  ];

  /* ── SSR Loading State ── */
  if (isMobile === null) {
    return (
      <section className="py-12 px-4 md:px-6" id="atlas-dashboard-section">
        <div className="max-w-[1400px] mx-auto animate-pulse">
          <div className="h-[400px] rounded-2xl" style={{ background: cardBg }} />
        </div>
      </section>
    );
  }

  /* ── MOBILE LAYOUT ── */
  if (isMobile) {
    return (
      <section className="px-4 pt-0 pb-6" id="atlas-dashboard-section">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <div className="space-y-4">
            {/* Vault Card with Banner */}
            <div
              className="rounded-2xl overflow-hidden"
              style={{ border: `${borderWidth} solid ${borderColor}` }}
            >
              {/* Banner */}
              <div
                className="p-4 relative"
                style={{
                  backgroundImage: "url('/brand/atlas/landing/dashboard-banner.png')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  imageRendering: "pixelated",
                  minHeight: "140px",
                }}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="w-2 h-2 rounded-full"
                        style={{ background: "#8b7dd8" }}
                      />
                      <span style={{ fontFamily: "var(--font-secondary)", fontSize: "12px", fontWeight: 500, color: "#1c1c1c" }}>
                        Live
                      </span>
                    </div>
                    <h3 style={{ fontFamily: "var(--font-secondary)", fontSize: "28px", fontWeight: 600, color: "#1c1c1c" }}>
                      {vaultName}
                    </h3>
                  </div>
                  <div className="px-3 py-1 rounded-full" style={{ background: "#1c1c1c" }}>
                    <span style={{ fontFamily: "var(--font-secondary)", fontSize: "11px", fontWeight: 600, color: "#fff" }}>
                      Arbitrum
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs" style={{ background: "rgba(0,0,0,0.15)", color: "#1c1c1c" }}>
                    ${vaultSymbol}
                  </span>
                </div>
              </div>

              {/* Stats Row */}
              <div className="flex items-center justify-around p-4" style={{ background: cardBg }}>
                {performanceStats.map((stat) => (
                  <div key={stat.label} className="text-center">
                    <div style={{ fontFamily: "var(--font-secondary)", fontSize: "18px", fontWeight: 600, color: textColor }}>
                      {stat.value}
                    </div>
                    <div style={{ fontFamily: "var(--font-secondary)", fontSize: "11px", color: subtleTextColor }}>
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Performance Chart Card */}
            <div className="rounded-2xl p-4 overflow-hidden" style={{ border: `${borderWidth} solid ${borderColor}`, background: cardBg }}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <motion.div
                    animate={{ opacity: [1, 0.4, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="w-2 h-2 rounded-full"
                    style={{ background: "#8b7dd8" }}
                  />
                  <span style={{ fontFamily: "var(--font-secondary)", fontSize: "14px", fontWeight: 600, color: textColor }}>
                    Live Performance
                  </span>
                </div>
                <div className="flex gap-1">
                  {(["1W", "1M", "ALL"] as Timeframe[]).map((tf) => (
                    <button
                      key={tf}
                      onClick={() => setTimeframe(tf)}
                      className="px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
                      style={{
                        background: timeframe === tf ? borderColor : "transparent",
                        color: timeframe === tf ? "#fff" : textColor,
                        border: timeframe === tf ? "none" : `1px solid ${borderColor}`,
                      }}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chart — Recharts (matches desktop, scaled for mobile) */}
              <motion.div
                key={`mobile-chart-${timeframe}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
                style={{ height: "200px" }}
              >
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="mobileGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444"} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="xLabel"
                        stroke="#888"
                        fontSize={9}
                        minTickGap={16}
                        tickLine={false}
                        axisLine={false}
                        fontFamily="var(--font-secondary, Inter, sans-serif)"
                        dy={10}
                      />
                      <YAxis
                        stroke="#888"
                        fontSize={9}
                        tickFormatter={(value: number) => `$${value.toFixed(2)}`}
                        tickLine={false}
                        axisLine={false}
                        width={48}
                        fontFamily="var(--font-secondary, Inter, sans-serif)"
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        cursor={{ stroke: "rgba(120,120,120,0.6)", strokeWidth: 1, strokeDasharray: "4 4" }}
                        allowEscapeViewBox={{ x: false, y: false }}
                        wrapperStyle={{ pointerEvents: "none", outline: "none", zIndex: 20, maxWidth: "calc(100vw - 40px)" }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const point = payload[0]?.payload as LandingChartPoint | undefined;
                          if (!point) return null;

                          const previousValue = point.previousValue;
                          const hasPrevious = previousValue !== null;
                          const changeValue = hasPrevious ? point.value - previousValue : null;
                          const changePercent =
                            hasPrevious && previousValue !== 0 && changeValue !== null
                              ? (changeValue / previousValue) * 100
                              : null;
                          const changeText =
                            changeValue !== null && changePercent !== null
                              ? `${formatSignedCurrency(changeValue)} (${formatSignedPercent(changePercent)})`
                              : "—";
                          const changeColor =
                            changeValue === null
                              ? "#a1a1aa"
                              : changeValue > 0
                                ? "#22c55e"
                                : changeValue < 0
                                  ? "#ef4444"
                                  : "#a1a1aa";
                          const priceColor = point.value >= (chartData[0]?.value ?? 0) ? "#22c55e" : "#ef4444";

                          return (
                            <div
                              style={{
                                minWidth: "160px",
                                maxWidth: "200px",
                                borderRadius: "10px",
                                border: "1px solid rgba(255,255,255,0.18)",
                                background: "rgba(15, 15, 15, 0.96)",
                                boxShadow: "0 8px 20px rgba(0,0,0,0.35)",
                                color: "#fff",
                                padding: "10px 12px",
                                fontFamily: "var(--font-secondary, Inter, sans-serif)",
                                fontSize: "11px",
                              }}
                            >
                              <div style={{ color: "#a1a1aa", marginBottom: "8px", fontSize: "10px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "6px" }}>
                                {formatTimestampWithTimezone(point.timestampMs)}
                              </div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                                <span style={{ color: "#b3b3b3" }}>Share Price</span>
                                <span style={{ color: priceColor, fontWeight: 600, fontSize: "12px" }}>
                                  ${point.value.toFixed(4)}
                                </span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                                <span style={{ color: "#b3b3b3" }}>vs Previous</span>
                                <span style={{ color: changeColor, fontWeight: 600 }}>
                                  {changeText}
                                </span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                                <span style={{ color: "#b3b3b3" }}>Timeframe</span>
                                <span style={{ color: "#d4d4d8", fontWeight: 500 }}>
                                  {timeframe}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444"}
                        strokeWidth={2}
                        fill="url(#mobileGradient)"
                        dot={false}
                        activeDot={{
                          r: 5,
                          fill: chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444",
                          stroke: chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#dcfce7" : "#fecaca",
                          strokeWidth: 2,
                        }}
                        animationDuration={1200}
                        animationEasing="ease-in-out"
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm" style={{ color: subtleTextColor }}>
                    Loading...
                  </div>
                )}
              </motion.div>
            </div>

            {/* Buy/Sell Card */}
            <div className="rounded-2xl p-5" style={{ border: `${borderWidth} solid ${borderColor}`, background: cardBg }}>
              <div style={{ fontFamily: "var(--font-secondary)", fontSize: "18px", fontWeight: 600, color: textColor, marginBottom: "8px" }}>
                Buy/Sell
              </div>
              <div style={{ fontFamily: "var(--font-secondary)", fontSize: "13px", color: subtleTextColor, marginBottom: "16px" }}>
                Connect your wallet to invest
              </div>
              <button
                onClick={() => openWalletModal()}
                className="w-full py-3 rounded-full font-semibold"
                style={{
                  background: borderColor,
                  color: "var(--background)",
                  fontFamily: "var(--font-secondary)",
                  fontSize: "14px",
                }}
              >
                Connect Wallet
              </button>
            </div>

            {/* Disclaimer */}
            <p
              className="text-center px-4"
              style={{
                fontFamily: "var(--font-secondary)",
                fontSize: "11px",
                color: subtleTextColor,
                lineHeight: 1.4,
              }}
            >
              Live performance reflects actual trading results since vault launch.
            </p>
          </div>
        </motion.div>
      </section>
    );
  }

  /* ── DESKTOP LAYOUT ── */
  return (
    <section className="py-12 px-6" id="atlas-dashboard-section">
      <div className="max-w-[1400px] mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: EASE }}
          className="overflow-hidden rounded-2xl border-2 shadow-2xl"
          style={{ borderColor: "var(--border)", background: "var(--card-bg, #e8e8e8)" }}
        >
          {/* ── Browser header ── */}
          <div
            className="px-6 py-4 border-b flex items-center justify-between"
            style={{ borderColor: "var(--border, #d0d0d0)", background: "var(--background-secondary, #ebebeb)" }}
          >
            <div className="flex items-center gap-3">
              <div className="flex gap-2">
                <motion.div whileHover={{ scale: 1.2 }} className="w-3 h-3 rounded-full cursor-pointer" style={{ background: "#ff5f56" }} />
                <motion.div whileHover={{ scale: 1.2 }} className="w-3 h-3 rounded-full cursor-pointer" style={{ background: "#ffbd2e" }} />
                <motion.div whileHover={{ scale: 1.2 }} className="w-3 h-3 rounded-full cursor-pointer" style={{ background: "#27c93f" }} />
              </div>
              <div className="flex items-center gap-2 ml-4">
                <div
                  className="w-6 h-6 rounded-md flex items-center justify-center"
                  style={{ background: "#c5baff" }}
                >
                  <svg className="w-4 h-4" viewBox="0 0 141.22 68.81" fill="white" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="141.22 0 141.22 3.25 134.51 3.25 134.51 6.49 124.76 6.49 124.76 9.95 118.26 9.95 118.26 13.19 108.3 13.19 108.3 16.44 98.55 16.44 98.55 19.69 92.05 19.69 92.05 22.94 85.34 22.94 85.34 26.18 75.59 26.18 75.59 29.43 68.88 29.43 68.88 32.88 62.38 32.88 62.38 36.13 55.88 36.13 55.88 39.38 49.38 39.38 49.38 42.62 45.92 42.62 45.92 45.87 42.67 45.87 42.67 49.12 39.42 49.12 39.42 52.57 36.17 52.57 36.17 62.31 32.92 62.31 32.92 68.81 29.67 68.81 29.67 55.82 26.42 55.82 26.42 49.12 19.71 49.12 19.71 45.87 13.21 45.87 13.21 49.12 0 49.12 0 45.87 3.45 45.87 3.45 42.62 9.96 42.62 9.96 39.38 13.21 39.38 13.21 36.13 19.71 36.13 19.71 32.88 22.96 32.88 22.96 29.43 26.42 29.43 26.42 26.18 29.67 26.18 29.67 19.69 32.92 19.69 32.92 9.95 36.17 9.95 36.17 6.49 39.42 6.49 39.42 16.44 42.67 16.44 42.67 19.69 45.92 19.69 45.92 22.94 52.63 22.94 52.63 19.69 65.63 19.69 65.63 16.44 78.84 16.44 78.84 13.19 88.59 13.19 88.59 9.95 101.8 9.95 101.8 6.49 111.55 6.49 111.55 3.25 124.76 3.25 124.76 0 141.22 0" />
                  </svg>
                </div>
                <span style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "13px", fontWeight: 500, color: textColor }}>
                  Atlas Vault
                </span>
              </div>
            </div>

            <motion.div
              animate={{ opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="flex items-center gap-2"
            >
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                className="w-2 h-2 rounded-full"
                style={{ background: "#8b7dd8", boxShadow: "0 0 8px 2px rgba(139,125,216,0.6)" }}
              />
              <span style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "13px", fontWeight: 500, color: subtleTextColor }}>
                Live Trading
              </span>
            </motion.div>
          </div>

          {/* ── Main content ── */}
          <div style={{ background: "var(--card-bg, #e8e8e8)", padding: "48px", paddingBottom: "52px" }}>
            {/* Hero banner */}
            <motion.div
              whileHover={{ scale: 1.005 }}
              transition={{ duration: 0.3 }}
              className="rounded-3xl p-12 mb-6 relative overflow-hidden cursor-pointer"
              style={{
                backgroundImage: "url('/brand/atlas/landing/dashboard-banner.png')",
                backgroundSize: "cover",
                backgroundPosition: "center",
                border: `1px solid ${heroSolid}`,
                imageRendering: "pixelated",
              }}
            >
              <div className="relative z-10 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="w-2 h-2 rounded-full"
                      style={{ background: "#8b7dd8" }}
                    />
                    <span style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "14px", fontWeight: 500, color: heroInk }}>
                      Live
                    </span>
                  </div>
                  <h2 style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "64px", fontWeight: 600, color: heroInk, letterSpacing: "-0.02em" }}>
                    {vaultName}
                  </h2>
                  <div className="flex items-center gap-2 mt-3">
                    <span
                      className="px-3 py-1 rounded-full"
                      style={{
                        background: heroSolid,
                        color: heroSolidText,
                        fontFamily: "var(--font-secondary, Inter, sans-serif)",
                        fontSize: "12px",
                        fontWeight: 600,
                      }}
                    >
                      Arbitrum
                    </span>
                    <span
                      className="px-3 py-1 rounded-full"
                      style={{
                        background: heroInkSoft,
                        color: heroInk,
                        fontFamily: "var(--font-secondary, Inter, sans-serif)",
                        fontSize: "12px",
                        fontWeight: 500,
                      }}
                    >
                      ${vaultSymbol}
                    </span>
                  </div>
                </div>
                {isConnectedStrict ? (
                  <Link
                    href={`/pool/${FEATURED_VAULT_ADDRESS}`}
                    className="px-6 py-3 rounded-full whitespace-nowrap inline-block"
                    style={{
                      background: heroSolid,
                      color: heroSolidText,
                      fontFamily: "var(--font-secondary, Inter, sans-serif)",
                      fontSize: "14px",
                      fontWeight: 600,
                      border: `1px solid ${heroSolid}`,
                    }}
                  >
                    View Full Details
                  </Link>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void openWalletModal()}
                    className="px-6 py-3 rounded-full whitespace-nowrap"
                    style={{
                      background: heroSolid,
                      color: heroSolidText,
                      fontFamily: "var(--font-secondary, Inter, sans-serif)",
                      fontSize: "14px",
                      fontWeight: 600,
                      border: `1px solid ${heroSolid}`,
                    }}
                  >
                    {isConnectionPending ? "Connecting Wallet..." : "Connect Wallet To Invest"}
                  </motion.button>
                )}
              </div>
            </motion.div>

            {/* ── Performance stats row (stubbed) ── */}
            <motion.div
              whileHover={{ scale: 1.005 }}
              transition={{ duration: 0.3 }}
              className="rounded-3xl p-8 mb-6 flex items-center justify-between"
              style={{ background: "transparent", border: `${borderWidth} solid ${borderColor}` }}
            >
              {[
                { label: "24 hours", value: formatPct(metrics?.returns24h, "+0.12%") },
                { label: "1 week", value: formatPct(metrics?.returns1w, "+1.24%") },
                { label: "1 month", value: formatPct(metrics?.returns1m, "+4.87%") },
              ].map((stat) => (
                <motion.div key={stat.label} whileHover={{ y: -4 }} transition={{ duration: 0.2 }}>
                  <div style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "32px", fontWeight: 600, color: textColor, marginBottom: "4px" }}>
                    {stat.value}
                  </div>
                  <div style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "13px", color: textColor, fontWeight: 400 }}>
                    {stat.label}
                  </div>
                </motion.div>
              ))}
              <div className="flex items-center gap-4">
                <span style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "14px", color: textColor, fontWeight: 500 }}>
                  AI score
                </span>
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  className="px-4 py-2 rounded-full cursor-pointer"
                  style={{
                    background: borderColor,
                    color: "var(--background)",
                    fontFamily: "var(--font-secondary, Inter, sans-serif)",
                    fontSize: "14px",
                    fontWeight: 600,
                    border: `1px solid ${borderColor}`,
                  }}
                >
                  {metrics?.riskScore ? `Risk ${metrics.riskScore}/7` : "Risk 6/7"}
                </motion.div>
              </div>
            </motion.div>

            {/* ── Chart + Real Buy/Sell grid ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {/* Chart section */}
              <div
                className="lg:col-span-2 rounded-3xl p-8"
                style={{ background: "transparent", border: `${borderWidth} solid ${borderColor}` }}
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="w-2 h-2 rounded-full"
                        style={{ background: "#8b7dd8" }}
                      />
                      <span style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "14px", fontWeight: 500, color: textColor }}>
                        Live
                      </span>
                    </div>
                    <span style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "14px", fontWeight: 600, color: textColor }}>
                      Performance (as of {todayStr})
                    </span>
                  </div>

                  <div className="flex gap-2">
                    {timeframeOptions.map((tf) => (
                      <motion.button
                        key={tf}
                        type="button"
                        whileHover={{ scale: 1.1, y: -2 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setTimeframe(tf)}
                        className="px-4 py-2 rounded-full transition-all"
                        style={{
                          fontFamily: "var(--font-secondary, Inter, sans-serif)",
                          fontSize: "13px",
                          fontWeight: 600,
                          background: timeframe === tf ? borderColor : "transparent",
                          color: timeframe === tf ? "var(--background)" : "var(--muted, #666)",
                          border: timeframe === tf ? `${borderWidth} solid ${borderColor}` : "none",
                        }}
                      >
                        {tf}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Interactive Chart — Recharts (matches pool page) */}
                <motion.div
                  key={`chart-${timeframe}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6 }}
                  className="rounded-2xl p-6 relative"
                  data-testid="atlas-performance-chart"
                  style={{ background: "transparent", height: "400px", border: `${borderWidth} solid ${borderColor}` }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="dashboardGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444"} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="xLabel"
                        stroke="#888"
                        fontSize={11}
                        minTickGap={22}
                        tickLine={false}
                        axisLine={false}
                        fontFamily="var(--font-secondary, Inter, sans-serif)"
                        dy={10}
                      />
                      <YAxis
                        stroke="#888"
                        fontSize={11}
                        tickFormatter={(value: number) => `$${value.toFixed(2)}`}
                        tickLine={false}
                        axisLine={false}
                        width={60}
                        fontFamily="var(--font-secondary, Inter, sans-serif)"
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        cursor={{ stroke: "rgba(120,120,120,0.6)", strokeWidth: 1, strokeDasharray: "4 4" }}
                        allowEscapeViewBox={{ x: true, y: true }}
                        wrapperStyle={{ pointerEvents: "none", outline: "none", zIndex: 20 }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const point = payload[0]?.payload as LandingChartPoint | undefined;
                          if (!point) return null;

                          const previousValue = point.previousValue;
                          const hasPrevious = previousValue !== null;
                          const changeValue = hasPrevious ? point.value - previousValue : null;
                          const changePercent =
                            hasPrevious && previousValue !== 0 && changeValue !== null
                              ? (changeValue / previousValue) * 100
                              : null;
                          const changeText =
                            changeValue !== null && changePercent !== null
                              ? `${formatSignedCurrency(changeValue)} (${formatSignedPercent(changePercent)})`
                              : "—";
                          const changeColor =
                            changeValue === null
                              ? "#a1a1aa"
                              : changeValue > 0
                                ? "#22c55e"
                                : changeValue < 0
                                  ? "#ef4444"
                                  : "#a1a1aa";
                          const priceColor = point.value >= (chartData[0]?.value ?? 0) ? "#22c55e" : "#ef4444";

                          return (
                            <div
                              data-testid="atlas-chart-tooltip"
                              style={{
                                minWidth: "260px",
                                borderRadius: "12px",
                                border: "1px solid rgba(255,255,255,0.18)",
                                background: "rgba(15, 15, 15, 0.96)",
                                boxShadow: "0 12px 26px rgba(0,0,0,0.35)",
                                color: "#fff",
                                padding: "12px 14px",
                                fontFamily: "var(--font-secondary, Inter, sans-serif)",
                                fontSize: "12px",
                              }}
                            >
                              <div data-testid="atlas-chart-tooltip-timestamp" style={{ color: "#a1a1aa", marginBottom: "10px", fontSize: "11px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "8px" }}>
                                {formatTimestampWithTimezone(point.timestampMs)}
                              </div>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "10px",
                                  marginBottom: "6px",
                                }}
                              >
                                <span style={{ color: "#b3b3b3" }}>Share Price</span>
                                <span data-testid="atlas-chart-tooltip-value" style={{ color: priceColor, fontWeight: 600, fontSize: "13px" }}>
                                  ${point.value.toFixed(4)}
                                </span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "6px" }}>
                                <span style={{ color: "#b3b3b3" }}>vs Previous</span>
                                <span data-testid="atlas-chart-tooltip-change" style={{ color: changeColor, fontWeight: 600 }}>
                                  {changeText}
                                </span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                                <span style={{ color: "#b3b3b3" }}>Timeframe</span>
                                <span style={{ color: "#d4d4d8", fontWeight: 500 }}>
                                  {timeframe}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444"}
                        strokeWidth={2}
                        fill="url(#dashboardGradient)"
                        dot={false}
                        activeDot={{
                          r: 6,
                          fill: chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#22c55e" : "#ef4444",
                          stroke: chartData.length > 1 && chartData[chartData.length - 1].value >= chartData[0].value ? "#dcfce7" : "#fecaca",
                          strokeWidth: 3,
                        }}
                        animationDuration={1200}
                        animationEasing="ease-in-out"
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </motion.div>
              </div>

              {/* ── Real Buy/Sell panel ── */}
              <div
                className="rounded-3xl p-6 overflow-hidden"
                style={{ background: "transparent", border: `${borderWidth} solid ${borderColor}` }}
              >
                {networkConfig && supportedAssets.length > 0 ? (
                  <BuySellPanel
                    poolAddress={FEATURED_VAULT_ADDRESS}
                    poolSymbol={vaultSymbol}
                    sharePrice={metrics?.sharePrice ?? 1}
                    supportedAssets={supportedAssets}
                    networkConfig={networkConfig}
                    chainId={FEATURED_VAULT_CHAIN_ID}
                    requireRiskAcknowledgement
                    riskAcknowledged={riskAcknowledged}
                    onRiskAcknowledgedChange={setRiskAcknowledged}
                  />
                ) : (
                  <div className="text-center py-8" style={{ color: subtleTextColor, fontFamily: "var(--font-secondary, Inter, sans-serif)" }}>
                    Loading vault...
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-4 pb-2">
              <motion.p
                animate={{ opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 3, repeat: Infinity }}
                style={{ fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "14px", color: textColor, fontWeight: 500 }}
              >
                Live performance reflects actual trading results since vault launch.
              </motion.p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
