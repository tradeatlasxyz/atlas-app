"use client";

import Link from "next/link";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeader } from "@/components/typography/SectionHeader";

function Stat({ value, label, delayMs = 0 }: { value: string; label: string; delayMs?: number }) {
  return (
    <Reveal delayMs={delayMs}>
      <div className="text-center">
        <div className="text-4xl md:text-5xl lg:text-6xl font-display font-light tracking-tight bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">
          {value}
        </div>
        <div className="text-sm text-muted mt-3">{label}</div>
      </div>
    </Reveal>
  );
}

function ProofTile({
  title,
  description,
  href,
  cta,
  delayMs = 0,
}: {
  title: string;
  description: string;
  href: string;
  cta: string;
  delayMs?: number;
}) {
  return (
    <Reveal delayMs={delayMs}>
      <Link href={href} className="block group h-full">
        <div className="card p-6 h-full hover:border-accent/40 transition-all duration-300 group-hover:-translate-y-1">
          <h3 className="text-xl font-semibold mb-2">{title}</h3>
          <p className="text-sm text-muted leading-relaxed mb-4">{description}</p>
          <span className="inline-flex items-center gap-2 text-accent text-sm font-medium">
            {cta}
            <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </div>
      </Link>
    </Reveal>
  );
}

export function ProofOfPerformance({
  formattedTvl,
  vaultCount,
  formattedStrategies,
  curationRate,
}: {
  formattedTvl: string;
  vaultCount: string;
  formattedStrategies: string;
  curationRate: string;
}) {
  return (
    <Section id="proof-of-performance">
      <Container>
        <Reveal>
          <SectionHeader
            eyebrow="Proof"
            title="Proof of Performance"
            subtitle="Live links and hard numbers that keep us honest."
          />
        </Reveal>

        <div className="card p-8 md:p-10 mb-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <Stat value={formattedTvl} label="Total Value Locked" delayMs={0} />
            <Stat value={vaultCount} label="Active Vaults" delayMs={80} />
            <Stat value={formattedStrategies} label="Strategies Tested" delayMs={160} />
            <Stat value={curationRate} label="Pass Curation" delayMs={240} />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <ProofTile
            delayMs={0}
            title="Live Vault Links"
            description="Track real-time performance on-chain for deployed Atlas strategies."
            href="/performance"
            cta="View Performance"
          />
          <ProofTile
            delayMs={80}
            title="Protocol Stats"
            description="See TVL, vault counts, and network breakdowns across the protocol."
            href="/stats"
            cta="View Stats"
          />
          <ProofTile
            delayMs={160}
            title="Explore Vaults"
            description="Browse vaults by network, strategy, and performance profile."
            href="/explore"
            cta="Explore"
          />
        </div>
      </Container>
    </Section>
  );
}
