"use client";

import Link from "next/link";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

type RiskTier = "low" | "medium" | "high" | "degen";

interface CuratedVaultCardProps {
  vault: {
    address: string;
    name: string;
    symbol: string;
    tvl: number;
    returns1m: number;
    riskScore: number;
    riskTier?: RiskTier;
    aiScore?: number;
    network: number;
  };
}

const RISK_COLORS = {
  low: "bg-green-500/20 text-green-400",
  medium: "bg-yellow-500/20 text-yellow-400",
  high: "bg-orange-500/20 text-orange-400",
  degen: "bg-red-500/20 text-red-400",
};

export function CuratedVaultCard({ vault }: CuratedVaultCardProps) {
  const chainId = vault.network ?? DEFAULT_CHAIN_ID;
  const formattedTvl = vault.tvl >= 1000000
    ? `$${(vault.tvl / 1000000).toFixed(2)}M`
    : vault.tvl >= 1000
      ? `$${(vault.tvl / 1000).toFixed(1)}K`
      : `$${vault.tvl}`;

  const monthReturn = vault.returns1m ?? 0;
  const liveReturnFormatted = `${monthReturn >= 0 ? "+" : ""}${monthReturn.toFixed(2)}%`;
  const isPositive = monthReturn >= 0;

  return (
    <div className="card p-6 hover:border-accent/50 transition-all duration-300 hover:-translate-y-1 relative overflow-hidden group">
      {/* God Mode Badge */}
      <div className="absolute top-0 right-0">
        <div className="bg-gradient-to-r from-accent to-accent2 text-background text-xs font-bold px-3 py-1 rounded-bl-lg">
          GOD MODE
        </div>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-4 pr-20">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-bold text-lg">{vault.name}</h3>
          </div>
          <p className="text-sm text-muted">{vault.symbol}</p>
        </div>
        {vault.riskTier && (
          <span className={`px-2 py-1 rounded text-xs font-medium ${RISK_COLORS[vault.riskTier]}`}>
            {vault.riskTier.toUpperCase()}
          </span>
        )}
      </div>

      {/* Description */}
      <p className="text-sm text-muted mb-4 line-clamp-2">Top-performing vault ranked by AI score.</p>

      {/* AI Score */}
      <div className="bg-accent/10 rounded-lg p-3 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted flex items-center gap-1">
            <svg className="w-4 h-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
            </svg>
            AI Score
          </span>
          <span className="font-bold text-accent">{(vault.aiScore ?? 0)}/100</span>
        </div>
        <div className="h-2 bg-background rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-accent to-accent2 rounded-full"
            style={{ width: `${vault.aiScore ?? 0}%` }}
          />
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <p className="text-xs text-muted mb-1">TVL</p>
          <p className="font-semibold">{formattedTvl}</p>
        </div>
        <div>
          <p className="text-xs text-muted mb-1">Live Return</p>
          <p className={`font-semibold ${isPositive ? "text-green-400" : "text-red-400"}`}>
            {liveReturnFormatted}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted mb-1">Risk Score</p>
          <p className="font-semibold">{vault.riskScore}</p>
        </div>
        <div>
          <p className="text-xs text-muted mb-1">Network</p>
          <p className="font-semibold">{chainId}</p>
        </div>
      </div>

      {/* Generation Info */}
      <div className="text-xs text-muted mb-4 flex items-center gap-2">
        <span>AI-ranked vault</span>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <Link
          href={`/pool/${vault.address}?network=${chainId}`}
          className="flex-1 btn-ghost py-2 rounded-lg text-sm font-medium text-center"
        >
          View Details
        </Link>
        <Link
          href={`/pool/${vault.address}?network=${chainId}`}
          className="flex-1 btn-primary py-2 rounded-lg text-sm font-medium text-center"
        >
          Deposit
        </Link>
      </div>
    </div>
  );
}
