"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Nav } from "@/components/nav";

import { BRAND_NAME } from "@/config/brand";
import { AtlasDashboard } from "@/components/home/AtlasDashboard";
import { WeDoThingsDifferently } from "@/components/home/WeDoThingsDifferently";
import { BackedBy } from "@/components/home/BackedBy";
import { HowItWorks } from "@/components/home/HowItWorks";
import { WaitlistSignup } from "@/components/home/WaitlistSignup";

import { fetchPools, type PoolMeta } from "@/lib/pools";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HomeContent() {
  const { data: poolsResponse } = useQuery({
    queryKey: ["featuredPools", DEFAULT_CHAIN_ID.toString()],
    queryFn: () => fetchPools(DEFAULT_CHAIN_ID.toString(), { limit: 10, offset: 0 }),
    staleTime: 5 * 60 * 1000,
    retry: 2,
    retryDelay: 3000,
  });
  const featuredVaults: PoolMeta[] = poolsResponse?.pools ?? [];

  return (
    <div className="min-h-screen overflow-x-hidden relative" style={{ background: "var(--background)" }}>


      {/* ── Grain overlay ── */}
      <div
        className="fixed inset-0 pointer-events-none z-[1] opacity-20 mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='4' numOctaves='6' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* ── Nav ── */}
      <motion.header
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: EASE }}
        className="fixed top-0 left-0 right-0 z-50 px-4 py-4 md:px-6 md:py-6"
      >
        <div className="max-w-[1400px] mx-auto">
          <Nav />
        </div>
      </motion.header>

      {/* ── Page content ── */}
      <main className="relative z-10">
        {/* Hero */}
        <section
          className="relative flex flex-col items-center px-4 pt-24 pb-0 md:px-6 md:pt-32 md:pb-10"
          id="atlas-hero-first-view"
          style={{ background: "transparent" }}
        >
          {/* Full-width animated banner GIF — above text */}
          <div className="max-w-[1400px] w-full relative z-10 px-4 md:px-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
              className="w-full overflow-hidden"
            >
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
            </motion.div>
          </div>

          {/* Title + subtitle below banner */}
          <div className="max-w-[1400px] w-full relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, ease: EASE }}
              className="text-center"
              style={{ marginTop: "clamp(24px, 6vw, 48px)", marginBottom: "45px" }}
            >
              <h1
                className="mx-auto max-w-[900px]"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(28px, 8vw, 72px)",
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.15,
                  color: "var(--foreground)",
                }}
              >
                Carrying the Future
                <br />
                of On Chain Intelligence.
              </h1>

              <p
                className="mx-auto mt-4 md:mt-6 max-w-[600px] opacity-60 px-2"
                style={{
                  fontFamily: "var(--font-secondary, Inter, sans-serif)",
                  fontSize: "clamp(14px, 3.5vw, 16px)",
                  lineHeight: 1.6,
                  color: "var(--foreground)",
                }}
              >
                Algorithm driven vaults that analyze massive market data and execute only proven strategies.
              </p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
                className="mt-6 md:mt-10"
              >
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 md:px-7 md:py-3 font-medium transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  style={{
                    fontFamily: "var(--font-secondary, Inter, sans-serif)",
                    fontSize: "clamp(14px, 4vw, 20px)",
                    background: "var(--foreground)",
                    color: "var(--background)",
                    border: "1px solid var(--foreground)",
                  }}
                >
                  Explore Vaults
                  <svg className="h-4 w-4 md:h-5 md:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Interactive Dashboard */}
        <AtlasDashboard />

        {/* We do things differently + Feature cards */}
        <WeDoThingsDifferently />

        {/* Backed by partners + Halftone illustration */}
        <BackedBy />

        {/* How it works — step cards */}
        <HowItWorks />

        {/* Waitlist + vault cards */}
        <WaitlistSignup cards={featuredVaults} />

        {/* Footer */}
        <footer>
          {/* Footer animation */}
          <div className="relative overflow-hidden" style={{ height: "clamp(190px, 34vw, 600px)" }}>
            <motion.img
              src="/brand/atlas/landing/footer-animation.gif"
              alt=""
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="illustration-tint"
              style={{
                position: "absolute",
                bottom: 0,
                left: "50%",
                transform: "translateX(-50%)",
                width: "min(2000px, 170vw)",
                height: "auto",
                pointerEvents: "none",
                opacity: 0.92,
                imageRendering: "pixelated",
              }}
            />
          </div>

          {/* Copyright — below the GIF */}
          <div className="py-4 px-4 text-center">
            <p className="text-[10px] sm:text-sm" style={{ color: "var(--muted)", fontFamily: "var(--font-secondary, Inter, sans-serif)" }}>
              © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
