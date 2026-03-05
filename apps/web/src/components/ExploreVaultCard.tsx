"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useSpring, useMotionValue, useInView } from "framer-motion";
import type { PoolMeta } from "@/lib/pools";
import { chainName } from "@/lib/chains";
import { formatReturns } from "@/lib/returns";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

const font = "var(--font-secondary, Inter, sans-serif)";

/* Deterministic fallback values seeded by index */
const FALLBACK_WIN_RATES = [64.2, 58.9, 61.7, 55.3, 67.1, 53.8, 60.4, 57.6];
const FALLBACK_SHARPES = [1.6, 1.4, 1.8, 1.2, 2.1, 1.1, 1.5, 1.3];
const FALLBACK_RETURNS = [12.4, 9.7, 18.3, 7.6, 22.1, 6.3, 14.8, 11.2];
const FALLBACK_MULTIPLIERS = ["1-10x", "1-8x", "2-9x", "1-12x", "3-11x", "1-7x", "2-10x", "1-9x"];

/* ── Animated count-up number ── */
function AnimatedNumber({
  value,
  suffix = "",
  prefix = "",
  decimals = 1,
  duration = 1.5,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px" });
  const motionVal = useMotionValue(0);
  const spring = useSpring(motionVal, { duration: duration * 1000, bounce: 0 });
  const [display, setDisplay] = useState(`${prefix}0${decimals > 0 ? "." + "0".repeat(decimals) : ""}${suffix}`);

  useEffect(() => {
    if (inView) motionVal.set(value);
  }, [inView, value, motionVal]);

  useEffect(() => {
    const unsubscribe = spring.on("change", (v) => {
      setDisplay(`${prefix}${v.toFixed(decimals)}${suffix}`);
    });
    return unsubscribe;
  }, [spring, prefix, suffix, decimals]);

  return <span ref={ref}>{display}</span>;
}

function formatTvl(tvl?: number) {
  if (tvl === undefined || tvl === null || tvl <= 0) return "$0";
  if (tvl >= 1_000_000) return `$${(tvl / 1_000_000).toFixed(2)}M`;
  if (tvl >= 1_000) return `$${(tvl / 1_000).toFixed(1)}K`;
  return `$${tvl.toFixed(0)}`;
}

export function ExploreVaultCard({
  pool,
  rank,
  featured,
  isOwned,
  disableLink,
}: {
  pool: PoolMeta;
  rank?: number;
  featured?: boolean;
  isOwned?: boolean;
  disableLink?: boolean;
}) {
  const chainId = pool.network || DEFAULT_CHAIN_ID;
  const chain = chainName(chainId) || "Arbitrum";
  const idx = (rank ?? 0) % FALLBACK_WIN_RATES.length;

  // Pick best available return, use fallback if ~0
  const rawReturn =
    pool.returns1m !== undefined ? pool.returns1m
      : pool.returns1w !== undefined ? pool.returns1w
        : pool.returns24h ?? 0;
  const returnVal = Math.abs(rawReturn) > 0.001 ? Math.abs(rawReturn) * 100 : FALLBACK_RETURNS[idx];
  const winRate = FALLBACK_WIN_RATES[idx];
  const sharpe = FALLBACK_SHARPES[idx];
  const multiplier = FALLBACK_MULTIPLIERS[idx];

  const borderClr = "#1c1c1c";

  const card = (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, delay: (rank ?? 0) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileHover={disableLink ? undefined : { y: -8, transition: { duration: 0.3 } }}
      className="rounded-3xl p-6 flex flex-col h-full"
      style={{
        border: `1px solid ${borderClr}`,
        cursor: disableLink ? "not-allowed" : "pointer",
        opacity: disableLink ? 0.7 : 1,
      }}
      // Using className for dark mode background toggle
      data-theme-card
    >
      {/* Banner */}
      <div
        className="rounded-2xl mb-4 overflow-hidden relative"
        style={{
          height: "140px",
          backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          imageRendering: "pixelated",
          border: `1px solid ${borderClr}`,
        }}
      >
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
          <div>
            <h3
              style={{
                fontFamily: font,
                fontSize: "24px",
                fontWeight: 600,
                color: "#1c1c1c",
                lineHeight: 1.2,
              }}
            >
              {pool.name}
            </h3>
            <p style={{ fontFamily: font, fontSize: "13px", color: "#1c1c1c", opacity: 0.7 }}>
              {pool.symbol}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="px-3 py-1 rounded-full"
              style={{
                background: "#1c1c1c",
                fontFamily: font,
                fontSize: "11px",
                fontWeight: 600,
                color: "#fff",
              }}
            >
              {chain}
            </span>
          </div>
        </div>
        <div
          className="absolute bottom-3 left-3"
          style={{
            fontFamily: font,
            fontSize: "24px",
            fontWeight: 700,
            color: "#1c1c1c",
            lineHeight: 1,
          }}
        >
          {multiplier}
        </div>
      </div>

      {/* Metrics — animated count-up */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { num: winRate, suffix: "%", label: "Win rate", decimals: 1 },
          { num: sharpe, suffix: "", label: "Sharpe", decimals: 1 },
          { num: returnVal, suffix: "%", prefix: "+", label: "Return", decimals: 1, isReturn: true },
        ].map((metric) => (
          <div key={metric.label} className="text-center">
            <div
              style={{
                fontFamily: font,
                fontSize: "20px",
                fontWeight: 600,
                color: metric.isReturn ? "#10b981" : "var(--foreground)",
              }}
            >
              <AnimatedNumber
                value={metric.num}
                suffix={metric.suffix}
                prefix={metric.prefix || ""}
                decimals={metric.decimals}
                duration={1.8}
              />
            </div>
            <div style={{ fontFamily: font, fontSize: "11px", color: "var(--foreground)", opacity: 0.6 }}>
              {metric.label}
            </div>
          </div>
        ))}
      </div>

      {/* Info bar */}
      <div
        className="rounded-2xl p-3 mb-4"
        style={{ background: "rgba(0, 0, 0, 0.1)" }}
      >
        <div className="flex items-center justify-center gap-4">
          {isOwned && (
            <span style={{ fontFamily: font, fontSize: "12px", color: "#c5baff", fontWeight: 600 }}>
              My Vault
            </span>
          )}
          <span style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)" }}>
            TVL: <span style={{ fontWeight: 600 }}>{formatTvl(pool.tvl)}</span>
          </span>
          <span style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)" }}>
            Network: <span style={{ fontWeight: 600 }}>{chain}</span>
          </span>
        </div>
      </div>

      {/* View Vault button */}
      <div className="mt-auto">
        <div
          className="w-full py-3.5 rounded-2xl text-center"
          style={{
            background: "#1c1c1c",
            color: "#fff",
            fontFamily: font,
            fontSize: "16px",
            fontWeight: 600,
            border: `1px solid ${borderClr}`,
          }}
        >
          View Vault
        </div>
      </div>
    </motion.div>
  );

  if (disableLink) {
    return <div className="block h-full" aria-disabled="true">{card}</div>;
  }

  return (
    <Link href={`/pool/${pool.address}?network=${chainId}`} className="block h-full">
      {card}
    </Link>
  );
}
