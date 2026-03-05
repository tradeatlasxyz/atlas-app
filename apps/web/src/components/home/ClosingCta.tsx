"use client";

import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";

export function ClosingCta({ disableActions = false }: { disableActions?: boolean }) {
  return (
    <Section id="closing-cta" size="dense">
      <Container>
        <Reveal>
          <div className="relative overflow-hidden text-foreground">
            {/* Header */}
            <div className="relative px-6 pt-10 md:px-14 md:pt-14 text-center">
              {disableActions ? (
                <span className="btn-ghost px-6 py-3 rounded-full font-semibold inline-flex opacity-50 cursor-not-allowed" aria-disabled="true">
                  Explore Vaults →
                </span>
              ) : (
                <Link
                  href="/explore"
                  className="btn-ghost px-6 py-3 rounded-full font-semibold inline-flex"
                >
                  Explore Vaults →
                </Link>
              )}

              <h2 className="mt-8 text-3xl md:text-4xl lg:text-5xl font-display font-light tracking-tight">
                We Found These Strategies Using AI.
                <br />
                Can You Beat Them?
              </h2>
            </div>

            {/* Illustration */}
            <div className="relative mt-10 md:mt-12">
              <div className="relative mx-auto max-w-5xl px-4 md:px-10">
                <div className="relative h-[240px] sm:h-[280px] md:h-[340px] overflow-hidden rounded-xl">
                  {/* Stacking: frame behind, hands and glow on top so no weird overlay */}
                  <div className="pointer-events-none absolute inset-0 select-none" aria-hidden="true">
                    {/* Frame (back layer) */}
                    <div className="absolute inset-0 z-0">
                      <div className="absolute inset-y-[10%] left-1/2 -translate-x-1/2 w-[76%] rounded-xl border border-border bg-surface">
                        <svg
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          className="absolute inset-0 h-full w-full opacity-30"
                        >
                          <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(0,0,0,0.35)" strokeWidth="0.6" />
                          <line x1="0" y1="100" x2="100" y2="0" stroke="rgba(0,0,0,0.35)" strokeWidth="0.6" />
                        </svg>
                      </div>
                    </div>

                    {/* Hands (above frame) */}
                    <div className="absolute left-[-18%] top-1/2 -translate-y-1/2 z-10 w-[72%] max-w-[980px] opacity-95 mix-blend-multiply">
                      <Image
                        src="/brand/atlas/landing/cta-hands-left.webp"
                        alt=""
                        width={1800}
                        height={884}
                        className="w-full h-auto"
                      />
                    </div>
                    <div className="absolute right-[-18%] top-1/2 -translate-y-1/2 z-10 w-[72%] max-w-[980px] opacity-95 mix-blend-multiply">
                      <Image
                        src="/brand/atlas/landing/cta-hands-right.webp"
                        alt=""
                        width={1800}
                        height={843}
                        className="w-full h-auto"
                      />
                    </div>

                    {/* Center glow (above hands) */}
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[200px] md:w-[280px] opacity-90 mix-blend-multiply dark:mix-blend-screen">
                      <Image
                        src="/brand/atlas/landing/cta-glow.webp"
                        alt=""
                        width={800}
                        height={1330}
                        className="w-full h-auto"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="relative px-6 pb-10 pt-8 md:px-14 md:pb-14 text-center">
              <p className="mx-auto max-w-xl text-sm md:text-base text-muted">
                Algorithm-driven vaults that analyze massive market data and execute only proven strategies.
              </p>

              <div className="mt-8 flex items-center justify-center gap-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-12 w-12 rounded-xl bg-foreground/90 flex items-center justify-center"
                    aria-hidden="true"
                  >
                    <Image src="/brand/atlas/mark-accent.svg" alt="" width={22} height={22} className="w-5 h-5" />
                  </div>
                ))}
              </div>

              <div className="mt-3 text-xs text-muted">All Rights Reserved @ Atlas</div>
            </div>
          </div>
        </Reveal>
      </Container>
    </Section>
  );
}
