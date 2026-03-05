"use client";
import Link from "next/link";
import { RiskScoreBadge } from "./RiskScoreBadge";
import { AIScoreBadge } from "./AIScoreBadge";
import { formatReturns } from "@/lib/returns";
import { chainName } from "@/lib/chains";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

export type VaultCardProps = {
  pool: {
    address: string;
    name: string;
    symbol: string;
    tvl?: number;
    returns24h?: number;
    returns1w?: number;
    returns1m?: number;
    riskScore?: number;
    aiScore?: number;
    network?: number;
  };
};

export function VaultCard({ pool }: VaultCardProps) {
  const chainId = pool.network || DEFAULT_CHAIN_ID;
  return (
    <Link href={`/pool/${pool.address}?network=${chainId}`} className="block h-full">
      <div className="card p-5 hover:bg-surface-hover transition-colors h-full flex flex-col">
        <div className="space-y-3 flex-1">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm text-muted">Vault</div>
              <div className="text-xl font-semibold leading-snug line-clamp-2">{pool.name}</div>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <span className="px-3 py-1 rounded-full bg-surface text-sm">{pool.symbol}</span>
              <span className="px-3 py-1 rounded-full bg-surface-active text-xs">
                {chainName(chainId)}
              </span>
            </div>
          </div>

          {pool.tvl !== undefined && (
            <div className="text-sm">
              <span className="text-muted">TVL</span>{" "}
              <span className="font-semibold">
                ${pool.tvl.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 text-xs">
            {pool.returns24h !== undefined && (
              <div>
                <div className="text-muted">24h</div>
                <div className={pool.returns24h >= 0 ? "text-green-400" : "text-red-400"}>
                  {formatReturns(pool.returns24h)}
                </div>
              </div>
            )}
            {pool.returns1w !== undefined && (
              <div>
                <div className="text-muted">1W</div>
                <div className={pool.returns1w >= 0 ? "text-green-400" : "text-red-400"}>
                  {formatReturns(pool.returns1w)}
                </div>
              </div>
            )}
            {pool.returns1m !== undefined && (
              <div>
                <div className="text-muted">1M</div>
                <div className={pool.returns1m >= 0 ? "text-green-400" : "text-red-400"}>
                  {formatReturns(pool.returns1m)}
                </div>
              </div>
            )}
          </div>

          {pool.aiScore !== undefined && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">AI:</span>
              <AIScoreBadge score={pool.aiScore} size="sm" />
              <span
                className="text-xs text-muted cursor-help"
                title="AI score reflects strategy robustness, live returns, and risk profile."
              >
                ?
              </span>
            </div>
          )}

          {pool.riskScore !== undefined && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Risk:</span>
              <RiskScoreBadge score={pool.riskScore} />
            </div>
          )}
        </div>

        <div className="pt-3 text-xs text-muted break-all">{pool.address}</div>
      </div>
    </Link>
  );
}
