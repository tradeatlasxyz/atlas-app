"use client";

import { useState, useMemo } from "react";

const LOCK_TIERS = [
  { duration: "1 week", days: 7, multiplier: 1.0 },
  { duration: "1 month", days: 30, multiplier: 1.5 },
  { duration: "6 months", days: 180, multiplier: 2.5 },
  { duration: "1 year", days: 365, multiplier: 4.0 },
  { duration: "4 years", days: 1460, multiplier: 10.0 },
];

interface StakingCalculatorProps {
  baseApy?: number; // Base APY percentage
  totalStaked?: number; // Total tokens staked in protocol
}

export function StakingCalculator({ baseApy = 12, totalStaked = 10000000 }: StakingCalculatorProps) {
  const [stakeAmount, setStakeAmount] = useState<string>("10000");
  const [selectedTierIndex, setSelectedTierIndex] = useState<number>(2); // Default to 6 months

  const selectedTier = LOCK_TIERS[selectedTierIndex];

  const calculations = useMemo(() => {
    const amount = parseFloat(stakeAmount) || 0;
    const effectiveApy = baseApy * selectedTier.multiplier;
    const annualRewards = (amount * effectiveApy) / 100;
    const monthlyRewards = annualRewards / 12;
    const veWeight = amount * selectedTier.multiplier;
    const shareOfPool = totalStaked > 0 ? (veWeight / (totalStaked * 1.5)) * 100 : 0; // Assume avg 1.5x multiplier

    return {
      effectiveApy,
      annualRewards,
      monthlyRewards,
      veWeight,
      shareOfPool: Math.min(shareOfPool, 100),
    };
  }, [stakeAmount, selectedTier, baseApy, totalStaked]);

  return (
    <div className="card p-6 md:p-8">
      <h3 className="text-xl font-bold mb-6">Staking Calculator</h3>

      {/* Amount Input */}
      <div className="mb-6">
        <label className="block text-sm text-muted mb-2">Amount to Stake</label>
        <div className="relative">
          <input
            type="number"
            value={stakeAmount}
            onChange={(e) => setStakeAmount(e.target.value)}
            className="w-full bg-background border border-border rounded-lg py-3 px-4 pr-16 text-lg font-medium focus:outline-none focus:border-accent"
            placeholder="0"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted font-medium">
            $ATLAS
          </span>
        </div>
      </div>

      {/* Lock Duration Slider */}
      <div className="mb-8">
        <label className="block text-sm text-muted mb-2">Lock Duration</label>
        <input
          type="range"
          min={0}
          max={LOCK_TIERS.length - 1}
          value={selectedTierIndex}
          onChange={(e) => setSelectedTierIndex(parseInt(e.target.value))}
          className="w-full h-2 bg-border rounded-lg appearance-none cursor-pointer accent-accent"
        />
        <div className="flex justify-between mt-2 text-xs text-muted">
          {LOCK_TIERS.map((tier, i) => (
            <span
              key={tier.duration}
              className={i === selectedTierIndex ? "text-accent font-medium" : ""}
            >
              {tier.duration}
            </span>
          ))}
        </div>
      </div>

      {/* Selected Tier Info */}
      <div className="bg-accent/10 rounded-lg p-4 mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-muted">Lock Period</span>
          <span className="font-bold text-accent">{selectedTier.duration}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted">veWeight Multiplier</span>
          <span className="font-bold text-accent">{selectedTier.multiplier}x</span>
        </div>
      </div>

      {/* Results */}
      <div className="space-y-4">
        <div className="flex items-center justify-between py-3 border-b border-border">
          <span className="text-muted">Effective APY</span>
          <span className="text-2xl font-bold text-accent">
            {calculations.effectiveApy.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between py-3 border-b border-border">
          <span className="text-muted">Est. Annual Rewards</span>
          <span className="font-semibold">
            ${calculations.annualRewards.toLocaleString(undefined, { maximumFractionDigits: 0 })} USDC
          </span>
        </div>
        <div className="flex items-center justify-between py-3 border-b border-border">
          <span className="text-muted">Est. Monthly Rewards</span>
          <span className="font-semibold">
            ${calculations.monthlyRewards.toLocaleString(undefined, { maximumFractionDigits: 0 })} USDC
          </span>
        </div>
        <div className="flex items-center justify-between py-3 border-b border-border">
          <span className="text-muted">Your veWeight</span>
          <span className="font-semibold">
            {calculations.veWeight.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
        </div>
        <div className="flex items-center justify-between py-3">
          <span className="text-muted">Est. Share of Rewards</span>
          <span className="font-semibold">
            {calculations.shareOfPool.toFixed(4)}%
          </span>
        </div>
      </div>

      {/* Disclaimer */}
      <p className="text-xs text-muted mt-6 text-center">
        Estimates based on current reward rate. Actual returns may vary.
      </p>
    </div>
  );
}
