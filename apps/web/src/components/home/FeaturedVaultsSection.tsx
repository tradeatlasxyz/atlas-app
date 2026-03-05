"use client";

import Link from "next/link";
import { useRef } from "react";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeader } from "@/components/typography/SectionHeader";
import { ExploreVaultCard } from "@/components/ExploreVaultCard";
import type { PoolMeta } from "@/lib/pools";

export function FeaturedVaultsSection({
  vaults,
  isLoading,
  disableActions = false,
}: {
  vaults: PoolMeta[];
  isLoading?: boolean;
  disableActions?: boolean;
}) {
  const hasVaults = Boolean(vaults && vaults.length > 0);
  const showSkeletons = Boolean(isLoading) && !hasVaults;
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
    <Section id="featured-vaults">
      <Container>
        <Reveal>
          <SectionHeader
            eyebrow="Top performing AI-curated strategies"
            title="Featured Vaults"
            spacing="none"
          />
          <div className="mt-6 mb-10 md:mb-12 flex justify-center">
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

        {hasVaults ? (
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
              className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 -mb-4 scrollbar-hide"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {vaults.map((vault, index) => (
                <div
                  key={vault.address}
                  className="flex-none w-[calc((100%-2rem)/3)] min-w-[280px] snap-start"
                >
                  <Reveal delayMs={index * 80}>
                    <ExploreVaultCard pool={vault} rank={index + 1} featured disableLink={disableActions} />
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
        ) : showSkeletons ? (
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex-none w-[calc((100%-2rem)/3)] min-w-[280px]">
                <Reveal delayMs={idx * 80}>
                  <div className="border border-border rounded-xl h-full animate-pulse overflow-hidden">
                    <div className="w-full aspect-[5/3] bg-accent/5" />
                    <div className="p-4 space-y-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="h-4 bg-surface rounded" />
                        <div className="h-4 bg-surface rounded" />
                        <div className="h-4 bg-surface rounded" />
                      </div>
                      <div className="h-8 bg-surface rounded-lg" />
                    </div>
                  </div>
                </Reveal>
              </div>
            ))}
          </div>
        ) : (
          <Reveal delayMs={80}>
            <div className="border border-border rounded-xl p-8 text-center">
              <p className="text-muted mb-4">No featured vaults available right now.</p>
              {disableActions ? (
                <span className="btn-ghost px-6 py-3 rounded-full font-semibold inline-flex opacity-50 cursor-not-allowed" aria-disabled="true">
                  Explore All Vaults
                </span>
              ) : (
                <Link href="/explore" className="btn-ghost px-6 py-3 rounded-full font-semibold inline-flex">
                  Explore All Vaults
                </Link>
              )}
            </div>
          </Reveal>
        )}
      </Container>
    </Section>
  );
}
