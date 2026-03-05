"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeader } from "@/components/typography/SectionHeader";

/** Placeholder box with diagonal cross — matches the wireframe style. */
function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={`relative w-full aspect-[16/10] rounded-2xl border border-border bg-surface overflow-hidden ${className ?? ""}`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full text-border"
      >
        <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth="0.5" />
        <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" strokeWidth="0.5" />
      </svg>
    </div>
  );
}

const PROOF_POINTS = [
  {
    title: "Real Yield",
    description:
      "Vaults trade real assets on real markets. Revenue flows to depositors and token stakers.",
  },
  {
    title: "Track Record",
    description:
      "View live performance alongside historical backtests. Know what you're investing in.",
  },
  {
    title: "AI-Powered",
    description:
      "Thousands of strategy variations generated, backtested, and filtered by our AI engine before deployment.",
  },
  {
    title: "Fully On-Chain",
    description:
      "Every trade, every deposit, every withdrawal — transparent and verifiable on-chain at all times.",
  },
];

export function WhyAtlasWins({ disableActions = false }: { disableActions?: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const cardWidth = scrollRef.current.offsetWidth / 3;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -cardWidth : cardWidth,
      behavior: "smooth",
    });
  };

  return (
    <Section id="why-atlas-wins">
      <Container>
        <Reveal>
          <SectionHeader
            eyebrow="Top performing AI-curated strategies"
            title="Why Atlas Wins"
            subtitle="Atlas evolves and filters strategies with hard risk constraints, then ships vaults with transparent, verifiable performance."
            spacing="tight"
          />
          <div className="flex justify-center mb-10 md:mb-12">
            {disableActions ? (
              <span className="btn-ghost px-6 py-3 rounded-full font-semibold inline-flex opacity-50 cursor-not-allowed" aria-disabled="true">
                Explore Vaults →
              </span>
            ) : (
              <Link href="/explore" className="btn-ghost px-6 py-3 rounded-full font-semibold inline-flex">
                Explore Vaults →
              </Link>
            )}
          </div>
        </Reveal>

        {/* Scrollable cards carousel */}
        <div className="relative group/carousel">
          {/* Left arrow */}
          <button
            onClick={() => scroll("left")}
            className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-background border border-border shadow-md flex items-center justify-center text-muted hover:text-foreground hover:border-foreground/30 transition-all opacity-0 group-hover/carousel:opacity-100"
            aria-label="Scroll left"
            disabled={disableActions}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {/* Scrollable container */}
          <div
            ref={scrollRef}
            className="flex gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 -mb-4 scrollbar-hide"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {PROOF_POINTS.map((point, index) => (
              <div
                key={point.title}
                className="flex-none w-[calc((100%-3rem)/3)] min-w-[280px] snap-start"
              >
                <Reveal delayMs={index * 80}>
                  <div className="h-full">
                    <ImagePlaceholder className="mb-6" />

                    <h3 className="text-2xl md:text-3xl font-display font-light tracking-tight mb-2">
                      {point.title}
                    </h3>
                    <p className="text-sm md:text-base text-muted leading-relaxed">
                      {point.description}
                    </p>

                    <div className="mt-5 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-accent/20 to-accent2/20 border border-border">
                      <Image src="/brand/atlas/mark-accent.svg" alt="" width={20} height={20} />
                    </div>
                  </div>
                </Reveal>
              </div>
            ))}
          </div>

          {/* Right arrow */}
          <button
            onClick={() => scroll("right")}
            className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-background border border-border shadow-md flex items-center justify-center text-muted hover:text-foreground hover:border-foreground/30 transition-all opacity-0 group-hover/carousel:opacity-100"
            aria-label="Scroll right"
            disabled={disableActions}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </Container>
    </Section>
  );
}
