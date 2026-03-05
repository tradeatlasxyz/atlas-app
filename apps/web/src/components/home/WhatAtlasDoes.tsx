"use client";

import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeader } from "@/components/typography/SectionHeader";

function ValueCard({
  icon,
  title,
  description,
  delayMs = 0,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  delayMs?: number;
}) {
  return (
    <Reveal delayMs={delayMs}>
      <div className="card p-6 h-full hover:border-accent/30 transition-all duration-300 hover:-translate-y-1">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent/20 to-accent2/20 flex items-center justify-center text-accent mb-4">
          {icon}
        </div>
        <h3 className="text-xl font-semibold mb-2">{title}</h3>
        <p className="text-sm text-muted leading-relaxed">{description}</p>
      </div>
    </Reveal>
  );
}

export function WhatAtlasDoes() {
  return (
    <Section id="what-atlas-does">
      <Container>
        <Reveal>
          <SectionHeader
            eyebrow="Product"
            title="What Atlas Actually Does"
            subtitle="Atlas converts on-chain data into deployable strategies, then continuously tests, curates, and ships the survivors as vaults."
          />
        </Reveal>

        <div className="grid md:grid-cols-3 gap-6">
          <ValueCard
            delayMs={0}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4.5 19.5l6-6m0 0l-6-6m6 6h13.5"
                />
              </svg>
            }
            title="Evolve"
            description="Generate and backtest thousands of strategy variations across assets, timeframes, and regimes."
          />
          <ValueCard
            delayMs={80}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            title="Curate"
            description="Filter candidates with hard risk constraints and consistency checks. No cherry-picking."
          />
          <ValueCard
            delayMs={160}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M3.75 3v11.25A2.25 2.25 0 006 16.5h3.75v2.25L12 16.5h6A2.25 2.25 0 0020.25 14.25V3H3.75z"
                />
              </svg>
            }
            title="Deploy"
            description="Ship vetted strategies into vaults with transparent performance, so you can choose your exposure."
          />
        </div>
      </Container>
    </Section>
  );
}
