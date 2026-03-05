"use client";

import { Nav } from "@/components/nav";
import Link from "next/link";

// Deployed dHEDGE vaults on Arbitrum
const DEPLOYED_VAULTS = [
  {
    name: "BTC Trend 4H",
    address: "0x0000000000000000000000000000000000000001",
    asset: "BTC",
    strategy: "Trend Following",
    timeframe: "4H",
  },
  {
    name: "SOL Trend 1D",
    address: "0x6753bc8bdc68e158cdf44b8467c219ddd2242abe",
    asset: "SOL",
    strategy: "Trend Following",
    timeframe: "1D",
  },
  {
    name: "ETH Trend 1D",
    address: "0xbb3401ce5c9669a34ee96fdeb6de65a873478335",
    asset: "ETH",
    strategy: "Trend Following",
    timeframe: "1D",
  },
  {
    name: "BTC Momentum 1H",
    address: "0xd5aa51d85a31b041f7c40292546a66ded9249156",
    asset: "BTC",
    strategy: "Momentum",
    timeframe: "1H",
  },
  {
    name: "Baseline MarketGod",
    address: "0xe2112f78ccdd01e9e33d353efb6d9cb1aa7fbece",
    asset: "BTC",
    strategy: "MarketGod",
    timeframe: "4H",
  },
];

export default function PerformancePage() {
  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 space-y-8">
          {/* Header — centered to match wireframe */}
          <div className="text-center max-w-2xl mx-auto">
            <h1 className="text-3xl md:text-4xl font-display font-light tracking-tight flex items-center justify-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-accent" />
              Live Performance
            </h1>
            <p className="text-muted mt-2 text-sm">
              View public performance dashboards for all Atlas vaults
              and monitor real time on chain activity.
            </p>
          </div>

          {/* dHEDGE Vaults Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-display font-medium tracking-tight">
                dHEDGE Vaults (Arbitrum)
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-medium bg-accent/15 text-accent rounded-full">
                {DEPLOYED_VAULTS.length} Active Vaults
              </span>
            </div>

            {/* 3-column card grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {DEPLOYED_VAULTS.map((vault) => (
                <VaultPerformanceCard key={vault.address} vault={vault} />
              ))}
            </div>
          </div>

          {/* Strategy Discovery Link */}
          <div className="pt-4 border-t border-border">
            <Link
              href="/strategies/discovery"
              className="inline-flex items-center gap-2 text-foreground/60 hover:text-foreground hover:underline text-sm transition-colors"
            >
              <span>Browse All Discovered Strategies</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function VaultPerformanceCard({
  vault,
}: {
  vault: {
    name: string;
    address: string;
    asset: string;
    strategy: string;
    timeframe: string;
  };
}) {
  return (
    <div className="border border-border rounded-xl overflow-hidden flex flex-col">
      {/* Banner image */}
      <div
        className="relative aspect-[5/3] overflow-hidden"
        style={{
          backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          imageRendering: "pixelated",
        }}
      >
        {/* Overlay info */}
        <div className="absolute inset-0 p-3 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold leading-tight" style={{ color: "#1c1c1c" }}>{vault.name}</h3>
              <p className="text-xs mt-0.5" style={{ color: "#1c1c1c", opacity: 0.7 }}>{vault.strategy}</p>
            </div>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold" style={{ background: "#1c1c1c", color: "#fff" }}>
              {vault.asset}
            </span>
          </div>
        </div>
      </div>

      {/* Card body */}
      <div className="p-4 flex flex-col gap-3 flex-1">
        {/* Timeframe tag */}
        <div className="flex items-center">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface text-[10px] text-muted">
            Timeframe: <strong className="text-foreground">{vault.timeframe}</strong>
          </span>
        </div>

        {/* View Vault button */}
        <Link
          href={`/pool/${vault.address}?network=42161`}
          className="block w-full text-center py-2.5 rounded-lg text-xs font-semibold bg-foreground text-background hover:bg-foreground/90 transition-colors mt-auto"
        >
          View Vault →
        </Link>
      </div>
    </div>
  );
}
