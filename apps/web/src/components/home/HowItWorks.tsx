"use client";

import { motion, useInView } from "framer-motion";
import { useRef, useEffect, useCallback, useState } from "react";
import Link from "next/link";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const ACCENT_COLOR = "#c5baff";

const steps = [
  {
    number: "01",
    title: "Creation",
    description:
      "A vault is deployed with a statistically validated strategy and defined execution parameters.",
    image: "/brand/atlas/landing/how-it-works/step-01.png",
  },
  {
    number: "02",
    title: "Deposits",
    description:
      "You deposit assets and receive proportional vault shares representing your capital allocation.",
    image: "/brand/atlas/landing/how-it-works/step-02.png",
  },
  {
    number: "03",
    title: "Trading",
    description:
      "The vault executes the strategy autonomously based on predefined quantitative rules.",
    image: "/brand/atlas/landing/how-it-works/step-03.png",
  },
  {
    number: "04",
    title: "Performance Tracking",
    description:
      "Monitor returns, drawdowns, risk metrics, and on-chain activity in real time.",
    image: "/brand/atlas/landing/how-it-works/step-04.png",
  },
  {
    number: "05",
    title: "Withdrawals",
    description:
      "Redeem vault shares at any time for your underlying assets.",
    image: "/brand/atlas/landing/how-it-works/step-05.png",
  },
];

const CARD_WIDTH = 300;
const GAP = 16;
const SET_WIDTH = steps.length * (CARD_WIDTH + GAP);

/* ── Desktop Step Card (matching Atlas HowItWorks exactly) ── */
function StepCard({ step }: { step: (typeof steps)[0] }) {
  const font = "var(--font-secondary, Inter, sans-serif)";

  return (
    <div
      className="rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden cursor-grab active:cursor-grabbing flex-shrink-0 select-none"
      style={{
        background: "var(--card-bg, #eaeaea)",
        border: "1px solid var(--foreground)",
        width: `${CARD_WIDTH}px`,
        minHeight: "380px",
      }}
    >
      <div style={{ marginTop: "-4px" }}>
        {/* Step number */}
        <div
          style={{
            fontFamily: font,
            fontSize: "14px",
            fontWeight: 500,
            color: ACCENT_COLOR,
            marginBottom: "6px",
            letterSpacing: "0.05em",
          }}
        >
          {step.number}
        </div>

        {/* Step title */}
        <h3
          style={{
            fontFamily: font,
            fontSize: "20px",
            fontWeight: 400,
            lineHeight: 1.05,
            color: "var(--foreground)",
            maxWidth: "240px",
          }}
        >
          {step.title}
        </h3>
      </div>

      {/* Step description */}
      <p
        style={{
          fontFamily: font,
          fontSize: "12px",
          lineHeight: 1.5,
          color: "var(--foreground)",
          opacity: 0.6,
          maxWidth: "260px",
        }}
      >
        {step.description}
      </p>

      {/* Illustration — centered, from Figma export */}
      <img
        src={step.image}
        alt=""
        draggable={false}
        className="illustration-tint"
        style={{
          position: "absolute",
          left: "50%",
          top: step.number === "04" ? "calc(50% + 3px)" : "50%",
          transform: "translate(-50%, -50%)",
          height: "140px",
          objectFit: "contain",
          pointerEvents: "none",
          opacity: 1,
        }}
      />
    </div>
  );
}

/* ── Mobile: snap-scroll carousel ── */
function MobileStepCards() {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const font = "var(--font-secondary, Inter, sans-serif)";

  const scrollToStep = useCallback((index: number) => {
    const container = scrollRef.current;
    if (!container) return;
    const cardWidth = container.offsetWidth;
    const gap = 16;
    container.scrollTo({ left: index * (cardWidth + gap), behavior: "smooth" });
  }, []);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const handleScroll = () => {
      const cardWidth = container.offsetWidth;
      const gap = 16;
      const idx = Math.round(container.scrollLeft / (cardWidth + gap));
      setActiveIndex(Math.max(0, Math.min(steps.length - 1, idx)));
    };
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <div
        ref={scrollRef}
        className="overflow-x-auto pb-4 scroll-fade-x"
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          WebkitOverflowScrolling: "touch",
          scrollSnapType: "x mandatory",
          paddingLeft: "16px",
          paddingRight: "16px",
        }}
      >
        <style jsx>{`
          div::-webkit-scrollbar { display: none; }
        `}</style>
        <div className="flex gap-4">
          {steps.map((step) => (
            <div
              key={step.number}
              className="flex-shrink-0"
              style={{ width: "calc(100vw - 64px)", scrollSnapAlign: "center" }}
            >
              <div
                className="rounded-2xl p-6 flex flex-col relative overflow-hidden"
                style={{
                  border: "1px solid var(--foreground)",
                  background: "var(--card-bg, var(--background))",
                  minHeight: "340px",
                }}
              >
                <div
                  style={{
                    fontFamily: font,
                    fontSize: "14px",
                    fontWeight: 500,
                    color: ACCENT_COLOR,
                    marginBottom: "6px",
                    letterSpacing: "0.05em",
                  }}
                >
                  {step.number}
                </div>
                <h3
                  style={{
                    fontFamily: font,
                    fontSize: "20px",
                    fontWeight: 400,
                    color: "var(--foreground)",
                    marginBottom: "8px",
                    lineHeight: 1.1,
                  }}
                >
                  {step.title}
                </h3>

                {/* Step illustration — centered */}
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1, minHeight: "100px" }}>
                  <img
                    src={step.image}
                    alt=""
                    draggable={false}
                    className="illustration-tint"
                    style={{
                      height: "140px",
                      objectFit: "contain",
                      pointerEvents: "none",
                    }}
                  />
                </div>

                <p
                  style={{
                    fontFamily: font,
                    fontSize: "13px",
                    color: "var(--foreground)",
                    opacity: 0.6,
                    lineHeight: 1.6,
                  }}
                >
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Navigation dots */}
      <div className="flex justify-center gap-2 mt-3">
        {steps.map((_, idx) => (
          <button
            key={idx}
            onClick={() => scrollToStep(idx)}
            className="w-2 h-2 rounded-full transition-all"
            style={{
              background: "var(--foreground)",
              opacity: activeIndex === idx ? 1 : 0.25,
            }}
          />
        ))}
      </div>
    </>
  );
}

/* ── Desktop: infinite drag-scroll (matching Atlas exactly) ── */
function DesktopStepCards() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);

  // Initialize scroll to middle set
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = SET_WIDTH;
  }, []);

  // Wrap scroll for infinite loop
  const wrapScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollLeft >= SET_WIDTH * 2) el.scrollLeft -= SET_WIDTH;
    if (el.scrollLeft <= 0) el.scrollLeft += SET_WIDTH;
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", wrapScroll);
    return () => el.removeEventListener("scroll", wrapScroll);
  }, [wrapScroll]);

  const onMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    startX.current = e.pageX;
    scrollLeft.current = scrollRef.current?.scrollLeft ?? 0;
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !scrollRef.current) return;
    e.preventDefault();
    const dx = e.pageX - startX.current;
    scrollRef.current.scrollLeft = scrollLeft.current - dx;
  };

  const onMouseUp = () => {
    isDragging.current = false;
  };

  return (
    <div
      ref={scrollRef}
      className="overflow-x-auto"
      style={{
        scrollbarWidth: "none",
        msOverflowStyle: "none",
        padding: "12px 0",
        margin: "-12px 0",
        cursor: "grab",
      }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <style jsx>{`
        div::-webkit-scrollbar { display: none; }
      `}</style>
      <div className="flex" style={{ gap: `${GAP}px`, width: "max-content" }}>
        {/* 3 sets for infinite loop: clone | original | clone */}
        {[...steps, ...steps, ...steps].map((step, idx) => (
          <StepCard key={`step-${idx}`} step={step} />
        ))}
      </div>
    </div>
  );
}

/* Mobile detection hook */
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [breakpoint]);
  return isMobile;
}

export function HowItWorks() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" });
  const isMobile = useIsMobile();

  return (
    <section ref={sectionRef} className="px-0 md:px-6" style={{ marginTop: "80px", marginBottom: "20px" }}>
      <div className="max-w-[1400px] mx-auto">
        {/* Section title */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center"
          style={{ marginBottom: "64px" }}
        >
          <h2
            className="tracking-tight leading-[1.1] md:mx-auto px-4"
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(32px, 6vw, 72px)",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              maxWidth: "900px",
              color: "var(--foreground)",
            }}
          >
            How it works
          </h2>
        </motion.div>

        {/* Step cards */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          {isMobile ? <MobileStepCards /> : <DesktopStepCards />}
        </motion.div>

        {/* CTA button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.5, ease: EASE }}
          className="flex justify-center"
          style={{ marginTop: "48px" }}
        >
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-full font-semibold transition-transform hover:scale-[1.05] active:scale-[0.98]"
            style={{
              background: "var(--foreground)",
              color: "var(--background)",
              fontFamily: "var(--font-secondary, Inter, sans-serif)",
              fontSize: "14px",
              fontWeight: 600,
              border: "1px solid var(--foreground)",
              padding: "10px 24px",
            }}
          >
            Create Atlas Vault
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
