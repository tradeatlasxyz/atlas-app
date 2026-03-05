"use client";

import { useState } from "react";
import { StakingStats } from "@/hooks/useStakingContract";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

interface ClaimRewardsButtonProps {
  stats: StakingStats | null;
  isLoading: boolean;
  onClaim: () => Promise<string | null>;
  isConnected: boolean;
}

export function ClaimRewardsButton({
  stats,
  isLoading,
  onClaim,
  isConnected,
}: ClaimRewardsButtonProps) {
  const { openWalletModal } = useWalletConnectAction();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const earnedRewards = parseFloat(stats?.earnedRewards || "0");
  const hasRewards = earnedRewards > 0;

  const handleClaim = async () => {
    if (!hasRewards) return;

    setError(null);
    setIsPending(true);

    try {
      await onClaim();
    } catch (err) {
      console.error("Claim error:", err);
      setError(err instanceof Error ? err.message : "Failed to claim rewards");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-accent/15 to-accent/5 border border-accent/30 rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">Your Rewards</h3>
        <span className="text-xs text-accent bg-accent/20 px-2 py-1 rounded">
          USDC
        </span>
      </div>

      {isLoading ? (
        <div className="h-12 bg-background-secondary rounded animate-pulse mb-4" />
      ) : (
        <p className="text-4xl font-bold text-accent mb-4">
          ${earnedRewards.toFixed(2)}
        </p>
      )}

      {stats && (
        <p className="text-sm text-muted mb-4">
          Staked: {parseFloat(stats.stakedBalance).toLocaleString(undefined, { maximumFractionDigits: 4 })} ATLAS
        </p>
      )}

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {!isConnected ? (
        <button
          onClick={() => void openWalletModal()}
          className="w-full py-3 px-4 bg-accent text-[#232323] font-medium rounded-lg transition-all hover:brightness-110 active:scale-[0.98] shadow-md"
        >
          Connect Wallet
        </button>
      ) : (
        <button
          onClick={handleClaim}
          disabled={!hasRewards || isPending || isLoading}
          className="w-full py-3 px-4 bg-accent hover:brightness-110 disabled:bg-muted/30 disabled:cursor-not-allowed text-[#232323] font-medium rounded-lg transition-all"
        >
          {isPending ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Claiming...
            </span>
          ) : hasRewards ? (
            "Claim Rewards"
          ) : (
            "No Rewards to Claim"
          )}
        </button>
      )}

      <p className="text-xs text-muted/70 mt-4 text-center">
        Rewards can be claimed anytime, even during the lock period.
      </p>
    </div>
  );
}
