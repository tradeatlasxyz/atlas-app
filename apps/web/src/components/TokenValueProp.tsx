"use client";

import Link from "next/link";
import { REVENUE_DISTRIBUTION } from "@/config/revenue";
import { DOCS_URL } from "@/config/brand";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeader } from "@/components/typography/SectionHeader";

// Configurable token distribution
const TOKEN_CONFIG = {
  symbol: "$ATLAS",
  stakerShare: REVENUE_DISTRIBUTION.stakerShare,
  referrerShare: REVENUE_DISTRIBUTION.referrerShare,
  treasuryShare: REVENUE_DISTRIBUTION.treasuryShare,
};

export function TokenValueProp() {
  const distributions = [
    {
      percentage: TOKEN_CONFIG.stakerShare,
      label: "To Stakers",
      description: "Direct revenue share",
      color: "from-emerald-400 to-teal-500",
      bgColor: "bg-emerald-500/10",
      textColor: "text-emerald-400",
    },
    {
      percentage: TOKEN_CONFIG.referrerShare,
      label: "To Referrers",
      description: "Referral reward program",
      color: "from-amber-400 to-orange-500",
      bgColor: "bg-amber-500/10",
      textColor: "text-amber-400",
    },
    {
      percentage: TOKEN_CONFIG.treasuryShare,
      label: "To Treasury",
      description: "Protocol development",
      color: "from-blue-400 to-cyan-500",
      bgColor: "bg-blue-500/10",
      textColor: "text-blue-400",
    },
  ];

  return (
    <Section className="relative overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-accent/5 to-transparent pointer-events-none" />

      <Container className="relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left: Content */}
          <div>
            <Reveal>
              <SectionHeader
                align="left"
                eyebrow="Tokenomics"
                title={
                  <>
                    The <span className="text-accent">{TOKEN_CONFIG.symbol}</span> Token
                  </>
                }
                subtitle={
                  <>
                    All vault management and performance fees are distributed to token holders.
                    <span className="text-foreground font-medium"> Real yield from real trading activity</span>, not
                    inflationary emissions.
                  </>
                }
                spacing="tight"
              />
            </Reveal>

            {/* Key benefits */}
            <div className="space-y-4 mb-8">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5 text-accent" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
                <p className="text-muted">
                  <span className="text-foreground font-medium">{TOKEN_CONFIG.stakerShare}% of fees</span> flow directly to stakers as USDC
                </p>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5 text-accent" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
                <p className="text-muted">
                  <span className="text-foreground font-medium">{TOKEN_CONFIG.referrerShare}% of fees</span> are allocated to referral rewards
                </p>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5 text-accent" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
                <p className="text-muted">
                  <span className="text-foreground font-medium">Protocol success = staker success</span> — fully aligned incentives
                </p>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap gap-4">
              <Link
                href="/staking"
                className="btn-primary px-6 py-3 rounded-full font-semibold"
              >
                Stake Now
              </Link>
              <Link
                href={DOCS_URL}
                className="btn-ghost px-6 py-3 rounded-full font-semibold"
              >
                Learn About Tokenomics
              </Link>
            </div>
          </div>

          {/* Right: Distribution visualization */}
          <div className="lg:pl-8">
            <Reveal delayMs={80}>
              <div className="card p-8 relative overflow-hidden">
              {/* Background decoration */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-3xl" />

              <h3 className="text-lg font-semibold mb-6 relative z-10">Fee Distribution</h3>

              <div className="space-y-6 relative z-10">
                {distributions.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${item.color}`} />
                        <span className="font-medium">{item.label}</span>
                      </div>
                      <span className={`text-2xl font-bold ${item.textColor}`}>
                        {item.percentage}%
                      </span>
                    </div>
                    <div className="h-2 bg-border rounded-full overflow-hidden">
                      <div
                        className={`h-full bg-gradient-to-r ${item.color} rounded-full transition-all duration-1000`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                    <p className="text-sm text-muted mt-1">{item.description}</p>
                  </div>
                ))}
              </div>

              {/* Total indicator */}
              <div className="mt-8 pt-6 border-t border-border relative z-10">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Total Fees Distributed</span>
                  <span className="text-xl font-bold text-accent">100%</span>
                </div>
              </div>
            </div>
            </Reveal>
          </div>
        </div>
      </Container>
    </Section>
  );
}
