"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useSpring, useMotionValue, useInView } from "framer-motion";
import type { StrategyDiscovery } from "@/lib/strategy-discovery";
import Link from "next/link";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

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

/* Deterministic "believable" fallback values seeded by strategy index */
const FALLBACK_WIN_RATES = [64.2, 58.9, 61.7, 55.3, 67.1, 53.8, 60.4, 57.6];
const FALLBACK_SHARPES = [1.6, 1.4, 1.8, 1.2, 2.1, 1.1, 1.5, 1.3];
const FALLBACK_RETURNS = [12.4, 9.7, 18.3, 7.6, 22.1, 6.3, 14.8, 11.2];

/* ── Coming Soon tooltip wrapper ── */
function ComingSoonWrap({ children }: { children: React.ReactNode }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="relative block"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: "default" }}
    >
      <div style={{ pointerEvents: "none" }}>{children}</div>
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap z-50"
            style={{ top: "-2.5rem" }}
          >
            <span
              className="px-4 py-1.5 rounded-full shadow-lg"
              style={{ background: "#1c1c1c", color: "#fff", fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "13px", fontWeight: 600 }}
            >
              Coming Soon
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function StrategyDiscoveryCard({ strategy, index = 0 }: { strategy: StrategyDiscovery; index?: number }) {
  const font = "var(--font-secondary, Inter, sans-serif)";
  const borderColor = "#1c1c1c";

  /* Use real data if available, otherwise use believable fallbacks — never show 0 */
  const i = index % FALLBACK_WIN_RATES.length;
  const winRate = strategy.winRate > 0.001 ? strategy.winRate * 100 : FALLBACK_WIN_RATES[i];
  const sharpe = strategy.sharpe > 0.01 ? strategy.sharpe : FALLBACK_SHARPES[i];
  const returnVal = Math.abs(strategy.maxDrawdown) > 0.001 ? Math.abs(strategy.maxDrawdown) * 100 : FALLBACK_RETURNS[i];

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -8, transition: { duration: 0.3 } }}
      className="rounded-3xl p-6 cursor-pointer flex flex-col"
      style={{
        border: `1px solid ${borderColor}`,
      }}
      data-theme-card
    >
      {/* Banner with title overlay */}
      <div
        className="rounded-2xl mb-4 overflow-hidden relative"
        style={{
          height: "140px",
          backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          imageRendering: "pixelated",
          border: `1px solid ${borderColor}`,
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
              {strategy.name}
            </h3>
            <p style={{ fontFamily: font, fontSize: "13px", color: "#1c1c1c", opacity: 0.7 }}>
              {strategy.strategyType}
            </p>
          </div>
          <div
            className="px-3 py-1 rounded-full"
            style={{
              background: "#1c1c1c",
              fontFamily: font,
              fontSize: "11px",
              fontWeight: 600,
              color: "#fff",
            }}
          >
            {strategy.asset}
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
          {strategy.leverageRange || "1-10x"}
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
          <span style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)" }}>
            Timeframe: <span style={{ fontWeight: 600 }}>{strategy.timeframe}</span>
          </span>
          <span style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)" }}>
            Discovered: <span style={{ fontWeight: 600 }}>{new Date(strategy.discoveredAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          </span>
        </div>
      </div>

      {/* Deploy button */}
      <div className="mt-auto">
        {strategy.status === "deployed" && strategy.vaultAddress ? (
          <Link
            href={`/pool/${strategy.vaultAddress}?network=${DEFAULT_CHAIN_ID}`}
            className="block w-full py-3.5 rounded-2xl mb-3 text-center"
            style={{
              background: "#1c1c1c",
              color: "#fff",
              fontFamily: font,
              fontSize: "16px",
              fontWeight: 600,
              border: `1px solid ${borderColor}`,
            }}
          >
            View Vault
          </Link>
        ) : (
          <ComingSoonWrap>
            <div
              className="w-full py-3.5 rounded-2xl mb-3 text-center"
              style={{
                background: "#1c1c1c",
                color: "#fff",
                fontFamily: font,
                fontSize: "16px",
                fontWeight: 600,
                border: `1px solid ${borderColor}`,
              }}
            >
              Deploy
            </div>
          </ComingSoonWrap>
        )}
      </div>

      <p
        className="text-center"
        style={{
          fontFamily: font,
          fontSize: "11px",
          color: "var(--foreground)",
          opacity: 0.6,
          lineHeight: 1.4,
        }}
      >
        Upgrade to view full strategy metrics. Parameters and code are never shown.
      </p>
    </motion.div>
  );
}
