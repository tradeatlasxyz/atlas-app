"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { getAssetMeta } from "@/lib/prices";

type ActivityType = "Deposit" | "Withdrawal" | "Trade";
type ActivityFilter = "all" | "deposits" | "withdrawals" | "trades";

interface ActivityEvent {
  type: ActivityType;
  txHash: string;
  blockNumber: number;
  timestamp: number;
  actor: string;
  outgoing?: {
    asset: string;
    amount: string;
    valueUsd?: number;
  };
  incoming?: {
    asset: string;
    amount: string;
    valueUsd?: number;
  };
}

interface DepositEvent {
  txHash: string;
  blockNumber: number;
  timestamp: number;
  investor: string;
  assetDeposited: string;
  amountDeposited: string;
  valueDeposited: number;
  fundTokensReceived: string;
}

interface WithdrawalEvent {
  txHash: string;
  blockNumber: number;
  timestamp: number;
  investor: string;
  valueWithdrawn: number;
  fundTokensWithdrawn: string;
}

interface ActivityTableProps {
  activities: ActivityEvent[];
  deposits?: DepositEvent[];
  withdrawals?: WithdrawalEvent[];
  isLoading?: boolean;
  chainId?: number;
  blockExplorer?: string;
  poolSymbol?: string;
}

function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function shortenTxHash(hash: string): string {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  // Less than 1 hour ago
  if (diff < 60 * 60 * 1000) {
    const mins = Math.floor(diff / (60 * 1000));
    return `${mins}m ago`;
  }
  // Less than 24 hours ago
  if (diff < 24 * 60 * 60 * 1000) {
    const hours = Math.floor(diff / (60 * 60 * 1000));
    return `${hours}h ago`;
  }
  // Less than 7 days ago
  if (diff < 7 * 24 * 60 * 60 * 1000) {
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    return `${days}d ago`;
  }
  // Older
  return date.toLocaleDateString();
}

function getAssetSymbol(address: string, chainId?: number): string {
  if (address === "multiple") return "Multiple Assets";
  const meta = getAssetMeta(address, chainId);
  return meta?.symbol || shortenAddress(address);
}

function formatAmount(amount: string, decimals: number = 18): string {
  const value = Number(BigInt(amount)) / Math.pow(10, decimals);
  if (value > 1000000) return `${(value / 1000000).toFixed(2)}M`;
  if (value > 1000) return `${(value / 1000).toFixed(2)}K`;
  return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

const typeColors: Record<ActivityType, string> = {
  Deposit: "text-green-400 bg-green-400/10",
  Withdrawal: "text-red-400 bg-red-400/10",
  Trade: "text-blue-400 bg-blue-400/10",
};

export function ActivityTable({
  activities,
  deposits,
  withdrawals,
  isLoading,
  chainId,
  blockExplorer = "https://basescan.org",
  poolSymbol = "POOL",
}: ActivityTableProps) {
  const [filter, setFilter] = useState<ActivityFilter>("all");

  const filteredActivities = useMemo(() => {
    if (filter === "deposits") {
      // Convert deposits to activity events for unified display
      return activities.filter((a) => a.type === "Deposit");
    }
    if (filter === "withdrawals") {
      // Convert withdrawals to activity events for unified display
      return activities.filter((a) => a.type === "Withdrawal");
    }
    if (filter === "trades") {
      return activities.filter((a) => a.type === "Trade");
    }
    return activities;
  }, [activities, filter]);

  const sortedActivities = useMemo(() => {
    return [...filteredActivities].sort((a, b) => b.timestamp - a.timestamp);
  }, [filteredActivities]);

  if (isLoading) {
    return (
      <div className="text-center text-muted py-12">
        <div className="animate-pulse">Loading activity…</div>
      </div>
    );
  }

  // Check if we have data to show
  const hasData = 
    (filter === "deposits" && deposits && deposits.length > 0) ||
    (filter === "withdrawals" && withdrawals && withdrawals.length > 0) ||
    (filter !== "deposits" && filter !== "withdrawals" && sortedActivities.length > 0);

  if (!hasData) {
    return (
      <div className="text-center text-muted py-12">
        No {filter === "all" ? "activity" : filter} found
      </div>
    );
  }

  const showDetailedView = filter === "deposits" || filter === "withdrawals";

  return (
    <div className="space-y-4">
      {/* Filter Buttons */}
      <div className="flex gap-2 flex-wrap">
        {(["all", "deposits", "withdrawals", "trades"] as ActivityFilter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? "bg-accent text-accent-foreground"
                : "bg-surface text-muted hover:bg-surface-hover hover:text-foreground"
            }`}
          >
            {f === "all" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Detailed Deposits Table */}
      {filter === "deposits" && deposits && deposits.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted border-b border-border">
              <tr>
                <th className="text-left py-3 px-2">Asset</th>
                <th className="text-right py-3 px-2">Amount</th>
                <th className="text-right py-3 px-2">Value (USD)</th>
                <th className="text-right py-3 px-2">{poolSymbol} Received</th>
                <th className="text-left py-3 px-2">Depositor</th>
                <th className="text-right py-3 px-2">Time</th>
                <th className="text-right py-3 px-2">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {deposits.map((deposit, idx) => (
                <tr key={`${deposit.txHash}-${idx}`} className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-2 font-semibold">
                    {getAssetSymbol(deposit.assetDeposited, chainId)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono">
                    {formatAmount(
                      deposit.amountDeposited,
                      getAssetMeta(deposit.assetDeposited, chainId)?.decimals
                    )}
                  </td>
                  <td className="py-3 px-2 text-right font-semibold text-green-400">
                    ${deposit.valueDeposited.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-2 text-right font-mono">
                    {formatAmount(deposit.fundTokensReceived)}
                  </td>
                  <td className="py-3 px-2">
                    <Link
                      href={`${blockExplorer}/address/${deposit.investor}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline font-mono text-xs"
                    >
                      {shortenAddress(deposit.investor)}
                    </Link>
                  </td>
                  <td className="py-3 px-2 text-right text-muted">
                    {formatTimestamp(deposit.timestamp)}
                  </td>
                  <td className="py-3 px-2 text-right">
                    <Link
                      href={`${blockExplorer}/tx/${deposit.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline font-mono text-xs"
                    >
                      {shortenTxHash(deposit.txHash)}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detailed Withdrawals Table */}
      {filter === "withdrawals" && withdrawals && withdrawals.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted border-b border-border">
              <tr>
                <th className="text-right py-3 px-2">{poolSymbol} Burned</th>
                <th className="text-right py-3 px-2">Value (USD)</th>
                <th className="text-left py-3 px-2">Withdrawer</th>
                <th className="text-right py-3 px-2">Time</th>
                <th className="text-right py-3 px-2">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {withdrawals.map((withdrawal, idx) => (
                <tr key={`${withdrawal.txHash}-${idx}`} className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-2 text-right font-mono">
                    {formatAmount(withdrawal.fundTokensWithdrawn)}
                  </td>
                  <td className="py-3 px-2 text-right font-semibold text-red-400">
                    ${withdrawal.valueWithdrawn.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-2">
                    <Link
                      href={`${blockExplorer}/address/${withdrawal.investor}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline font-mono text-xs"
                    >
                      {shortenAddress(withdrawal.investor)}
                    </Link>
                  </td>
                  <td className="py-3 px-2 text-right text-muted">
                    {formatTimestamp(withdrawal.timestamp)}
                  </td>
                  <td className="py-3 px-2 text-right">
                    <Link
                      href={`${blockExplorer}/tx/${withdrawal.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline font-mono text-xs"
                    >
                      {shortenTxHash(withdrawal.txHash)}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Unified Activity Table (for All or Trades) */}
      {!showDetailedView && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted border-b border-border">
              <tr>
                <th className="text-left py-3 px-2">Type</th>
                <th className="text-left py-3 px-2">Outgoing</th>
                <th className="text-left py-3 px-2">Incoming</th>
                <th className="text-left py-3 px-2">Actor</th>
                <th className="text-right py-3 px-2">Time</th>
                <th className="text-right py-3 px-2">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedActivities.map((activity, idx) => (
                <tr key={`${activity.txHash}-${idx}`} className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${typeColors[activity.type]}`}>
                      {activity.type}
                    </span>
                  </td>
                  <td className="py-3 px-2">
                    {activity.outgoing ? (
                      <div>
                        <div className="font-mono">
                          {formatAmount(
                            activity.outgoing.amount,
                            getAssetMeta(activity.outgoing.asset, chainId)?.decimals
                          )}
                        </div>
                        <div className="text-xs text-muted">{getAssetSymbol(activity.outgoing.asset, chainId)}</div>
                      </div>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td className="py-3 px-2">
                    {activity.incoming ? (
                      <div>
                        {activity.incoming.valueUsd ? (
                          <div className="font-semibold">${activity.incoming.valueUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                        ) : (
                          <div className="font-mono">
                            {formatAmount(
                              activity.incoming.amount,
                              getAssetMeta(activity.incoming.asset, chainId)?.decimals
                            )}
                          </div>
                        )}
                        <div className="text-xs text-muted">{getAssetSymbol(activity.incoming.asset, chainId)}</div>
                      </div>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td className="py-3 px-2">
                    <Link
                      href={`${blockExplorer}/address/${activity.actor}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline font-mono text-xs"
                    >
                      {shortenAddress(activity.actor)}
                    </Link>
                  </td>
                  <td className="py-3 px-2 text-right text-muted">
                    {formatTimestamp(activity.timestamp)}
                  </td>
                  <td className="py-3 px-2 text-right">
                    <Link
                      href={`${blockExplorer}/tx/${activity.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:underline font-mono text-xs"
                    >
                      {shortenTxHash(activity.txHash)}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
