"use client";

import { useEffect } from "react";
import { ethers } from "ethers";
import { useStakingContract } from "@/hooks/useStakingContract";
import { StakingStats } from "./StakingStats";
import { StakeForm } from "./StakeForm";
import { ClaimRewardsButton } from "./ClaimRewardsButton";

interface StakingDashboardProps {
  userAddress: string | null;
  signer: ethers.Signer | null;
  chainId?: number;
}

export function StakingDashboard({
  userAddress,
  signer,
  chainId,
}: StakingDashboardProps) {
  const {
    stats,
    isLoading,
    error,
    isStakingDeployed,
    needsNetworkSwitch,
    stake,
    withdraw,
    claimRewards,
    approve,
    refresh,
  } = useStakingContract(userAddress, signer, chainId);

  const isConnected = Boolean(userAddress);
  // Refresh on mount and when user changes
  useEffect(() => {
    refresh();
  }, [refresh, userAddress]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(refresh, 30000);
    return () => clearInterval(interval);
  }, [refresh]);

  if (!isStakingDeployed) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="card border border-border rounded-xl p-8 text-center">
          <div className="text-6xl mb-4">🚧</div>
          <h2 className="text-2xl font-display font-light tracking-tight text-foreground mb-2">Staking not available on this network</h2>
          <p className="text-muted max-w-md mx-auto">
            The staking contract address is not configured for this network yet. Once deployed, you&apos;ll be able to stake ATLAS and earn USDC rewards.
          </p>
          {needsNetworkSwitch && (
            <p className="text-muted/70 text-sm mt-4">
              Your wallet is connected to a different network. Switch networks to view the correct staking deployment.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center">
        <span className="inline-block text-xs font-medium text-accent bg-accent/20 px-3 py-1 rounded-full mb-4">
          Real Yield Staking
        </span>
        <h1 className="text-3xl md:text-4xl font-display font-light tracking-tight text-foreground mb-2">
          Stake ATLAS, Earn USDC
        </h1>
        <p className="text-muted max-w-2xl mx-auto">
          Earn real yield from vault performance fees. 80% of all performance fees are distributed to ATLAS stakers as USDC rewards.
        </p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Stats */}
      <StakingStats stats={stats} isLoading={isLoading} />

      {/* Main Content Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Stake/Unstake Form */}
        <StakeForm
          stats={stats}
          isLoading={isLoading}
          onStake={stake}
          onWithdraw={withdraw}
          onApprove={approve}
          isConnected={isConnected}
        />

        {/* Claim Rewards */}
        <ClaimRewardsButton
          stats={stats}
          isLoading={isLoading}
          onClaim={claimRewards}
          isConnected={isConnected}
        />
      </div>

      {/* How It Works */}
      <div className="card border border-border rounded-xl p-6">
        <h3 className="text-lg font-semibold text-foreground mb-4">How It Works</h3>
        <div className="grid md:grid-cols-4 gap-4">
          {[
                {
                  step: "1",
                  title: "Stake ATLAS",
                  description: "Deposit your ATLAS tokens into the staking contract",
                },
            {
              step: "2",
              title: "Vaults Generate Fees",
              description: "Trading vaults earn performance fees from profits",
            },
            {
              step: "3",
              title: "Fees Distributed",
              description: "80% of fees are converted to USDC for stakers",
            },
            {
              step: "4",
              title: "Claim Rewards",
              description: "Claim your USDC rewards anytime",
            },
          ].map((item) => (
            <div key={item.step} className="text-center">
              <div className="w-10 h-10 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-accent font-bold">{item.step}</span>
              </div>
              <h4 className="font-medium text-foreground mb-1">{item.title}</h4>
              <p className="text-sm text-muted/70">{item.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div className="card border border-border rounded-xl p-6">
        <h3 className="text-lg font-semibold text-foreground mb-4">FAQ</h3>
        <div className="space-y-4">
          {[
            {
              q: "What is the lock period?",
              a: "Staked tokens are locked for 3 days before you can withdraw. This prevents flash loan attacks and ensures fair reward distribution.",
            },
            {
              q: "Can I claim rewards during the lock period?",
              a: "Yes! Rewards can be claimed at any time, even while your tokens are locked.",
            },
            {
              q: "Where do rewards come from?",
              a: "Rewards come from vault performance fees. When vaults generate profits, 80% of the performance fee is distributed to stakers as USDC.",
            },
            {
              q: "How is APY calculated?",
              a: "APY is based on the current reward rate and total staked amount. It varies based on vault performance and total staking participation.",
            },
          ].map((item, index) => (
            <div key={index}>
              <h4 className="font-medium text-foreground mb-1">{item.q}</h4>
              <p className="text-sm text-muted">{item.a}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Disclaimer */}
      <p className="text-xs text-muted/70 text-center">
        Staking carries smart contract risk. Only stake what you can afford to lose. APY is variable and not guaranteed.
      </p>
    </div>
  );
}
