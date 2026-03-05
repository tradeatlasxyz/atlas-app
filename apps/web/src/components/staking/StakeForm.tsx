"use client";

import { useState } from "react";
import { StakingStats } from "@/hooks/useStakingContract";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

interface StakeFormProps {
  stats: StakingStats | null;
  isLoading: boolean;
  onStake: (amount: string) => Promise<string | null>;
  onWithdraw: (amount: string) => Promise<string | null>;
  onApprove: (amount: string) => Promise<string | null>;
  isConnected: boolean;
}

type Tab = "stake" | "unstake";

export function StakeForm({
  stats,
  isLoading,
  onStake,
  onWithdraw,
  onApprove,
  isConnected,
}: StakeFormProps) {
  const { openWalletModal } = useWalletConnectAction();
  const [activeTab, setActiveTab] = useState<Tab>("stake");
  const [amount, setAmount] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxAmount = activeTab === "stake" 
    ? stats?.stakingTokenBalance || "0"
    : stats?.stakedBalance || "0";

  const needsApproval = activeTab === "stake" && stats && 
    parseFloat(amount) > parseFloat(stats.stakingTokenAllowance);

  const canWithdraw = stats?.canWithdraw ?? true;
  const lockEndTime = stats?.lockEndTime || 0;
  const now = Math.floor(Date.now() / 1000);
  const timeUntilUnlock = lockEndTime > now ? lockEndTime - now : 0;

  const formatTimeRemaining = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const handleMaxClick = () => {
    setAmount(maxAmount);
  };

  const handleSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      setError("Please enter an amount");
      return;
    }

    setError(null);
    setIsPending(true);

    try {
      if (activeTab === "stake") {
        if (needsApproval) {
          await onApprove(amount);
        }
        await onStake(amount);
      } else {
        await onWithdraw(amount);
      }
      setAmount("");
    } catch (err) {
      console.error("Transaction error:", err);
      setError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setIsPending(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="card border border-border rounded-xl p-6">
        <h3 className="text-lg font-semibold text-foreground mb-4">Stake ATLAS</h3>
        <p className="text-muted mb-4">
          Connect your wallet to stake ATLAS tokens and earn USDC rewards.
        </p>
        <button
          onClick={() => void openWalletModal()}
          className="px-5 py-2.5 rounded-xl font-semibold text-sm transition-all bg-[#232323] text-white hover:bg-[#3a3a3a] active:scale-[0.98] shadow-md dark:bg-accent dark:text-[#232323] dark:hover:brightness-110"
        >
          Connect Wallet
        </button>
      </div>
    );
  }

  return (
    <div className="card border border-border rounded-xl p-6">
      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab("stake")}
          className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
            activeTab === "stake"
              ? "bg-accent text-[#232323]"
              : "bg-background-secondary text-muted hover:text-foreground"
          }`}
        >
          Stake
        </button>
        <button
          onClick={() => setActiveTab("unstake")}
          className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
            activeTab === "unstake"
              ? "bg-accent text-[#232323]"
              : "bg-background-secondary text-muted hover:text-foreground"
          }`}
        >
          Unstake
        </button>
      </div>

      {/* Amount Input */}
      <div className="mb-4">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-muted">Amount</label>
          <span className="text-sm text-muted/70">
            Balance: {parseFloat(maxAmount).toLocaleString(undefined, { maximumFractionDigits: 4 })} ATLAS
          </span>
        </div>
        <div className="relative">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.0"
            className="w-full bg-background-secondary border border-border rounded-lg py-3 px-4 pr-20 text-foreground text-lg focus:outline-none focus:border-accent"
          />
          <button
            onClick={handleMaxClick}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-accent hover:brightness-110 font-medium"
          >
            MAX
          </button>
        </div>
      </div>

      {/* Lock Warning for Unstake */}
      {activeTab === "unstake" && !canWithdraw && timeUntilUnlock > 0 && (
        <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
          <p className="text-amber-400 text-sm">
            🔒 Tokens are locked. Unlock in {formatTimeRemaining(timeUntilUnlock)}
          </p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Staking Not Available Warning */}
      {isConnected && stats && parseFloat(stats.stakingTokenBalance) > 0 && !stats.stakingTokenAllowance && parseFloat(amount) > 0 && (
        <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
          <p className="text-amber-400 text-sm">
            Staking contract not deployed on this network yet. Your ATLAS balance is displayed, but staking is not yet available.
          </p>
        </div>
      )}

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        disabled={
          isPending ||
          isLoading ||
          !amount ||
          parseFloat(amount) <= 0 ||
          (activeTab === "unstake" && !canWithdraw)
        }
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
            Processing...
          </span>
        ) : activeTab === "stake" ? (
          needsApproval ? "Approve & Stake" : "Stake ATLAS"
        ) : canWithdraw ? (
          "Unstake ATLAS"
        ) : (
          "Locked"
        )}
      </button>

      {/* Info Text */}
      <p className="text-xs text-muted/70 mt-4 text-center">
        {activeTab === "stake"
          ? "Staked tokens are locked for 3 days before withdrawal."
          : "Unstaking will return your ATLAS tokens to your wallet."}
      </p>
    </div>
  );
}
