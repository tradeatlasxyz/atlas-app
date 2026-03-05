"use client";

import { useEffect, useState } from "react";
import { useChainId } from "wagmi";
import { REVENUE_DISTRIBUTION } from "@/config/revenue";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";

interface RevenueStatsProps {
  totalFees?: number;
  stakerShare?: number;
  referrerShare?: number;
  treasuryShare?: number;
  totalStaked?: number;
  userShare?: number;
  userEarnings?: number;
  period?: string;
}

interface RevenueData {
  totalFees: number;
  period: string;
  networks: Array<{ network: string; fees: number }>;
}

interface StakingStatsData {
  totalStaked: string;
  rewardRate: string;
  rewardsDuration: number;
  lockDuration: number;
  periodFinish: number;
  estimatedApy: string;
}

interface UserStatsData {
  stakedBalance: string;
  earnedRewards: string;
  lockEndTime: number;
  canWithdraw: boolean;
  shareOfPool: string;
  stakingTokenBalance: string;
  stakingTokenAllowance: string;
}

export function RevenueStats({
  totalFees: propTotalFees,
  stakerShare: propStakerShare,
  referrerShare: propReferrerShare,
  treasuryShare: propTreasuryShare,
  totalStaked: propTotalStaked,
  userShare: propUserShare,
  userEarnings: propUserEarnings,
  period: propPeriod = "30 Days",
}: RevenueStatsProps) {
  const { address, isConnectedStrict } = useWalletConnectionState();
  const chainId = useChainId();
  
  // Use props if provided, otherwise fetch from APIs
  const useDynamicData = propTotalFees === undefined;
  
  const [revenueData, setRevenueData] = useState<RevenueData | null>(null);
  const [stakingStats, setStakingStats] = useState<StakingStatsData | null>(null);
  const [userStats, setUserStats] = useState<UserStatsData | null>(null);
  const [isLoading, setIsLoading] = useState(useDynamicData);
  const [error, setError] = useState<string | null>(null);

  // Fetch revenue data
  useEffect(() => {
    if (!useDynamicData) return;
    
    const fetchRevenue = async () => {
      try {
        const response = await fetch(`/api/revenue?network=${chainId}&period=30`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to fetch revenue data");
        const result = await response.json();
        if (result.status === "ok") {
          setRevenueData(result.data);
        }
      } catch (err) {
        console.error("Error fetching revenue:", err);
        setError("Failed to load revenue data");
      }
    };

    fetchRevenue();
  }, [chainId, useDynamicData]);

  // Fetch staking stats
  useEffect(() => {
    if (!useDynamicData) return;
    
    const fetchStakingStats = async () => {
      try {
        const response = await fetch(`/api/staking/stats?network=${chainId}`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to fetch staking stats");
        const result = await response.json();
        if (result.status === "ok") {
          setStakingStats(result.data);
        }
      } catch (err) {
        console.error("Error fetching staking stats:", err);
      }
    };

    fetchStakingStats();
  }, [chainId, useDynamicData]);

  // Fetch user stats
  useEffect(() => {
    if (!useDynamicData || !isConnectedStrict || !address) {
      setUserStats(null);
      return;
    }
    
    const fetchUserStats = async () => {
      try {
        const response = await fetch(`/api/staking/user/${address}?network=${chainId}`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to fetch user stats");
        const result = await response.json();
        if (result.status === "ok") {
          setUserStats(result.data);
        }
      } catch (err) {
        console.error("Error fetching user stats:", err);
      }
    };

    fetchUserStats();
  }, [chainId, address, isConnectedStrict, useDynamicData]);

  // Update loading state
  useEffect(() => {
    if (!useDynamicData) {
      setIsLoading(false);
      return;
    }
    // Only wait for userStats if user is connected
    const needsUserStats = isConnectedStrict && address;
    setIsLoading(Boolean(!revenueData || !stakingStats || (needsUserStats && !userStats)));
  }, [revenueData, stakingStats, userStats, isConnectedStrict, address, useDynamicData]);

  // Calculate values (use props if provided, otherwise use fetched data)
  const totalFees = propTotalFees ?? revenueData?.totalFees ?? 0;
  const stakerShare = propStakerShare ?? REVENUE_DISTRIBUTION.stakerShare;
  const referrerShare = propReferrerShare ?? REVENUE_DISTRIBUTION.referrerShare;
  const treasuryShare = propTreasuryShare ?? REVENUE_DISTRIBUTION.treasuryShare;
  const period = propPeriod ?? revenueData?.period ?? "30 Days";
  
  const totalStaked = propTotalStaked ?? (stakingStats ? parseFloat(stakingStats.totalStaked) : 0);
  const userShare = propUserShare ?? (userStats ? parseFloat(userStats.shareOfPool) : 0);
  
  // Calculate user earnings for 30 days
  // Option 1: Use earnedRewards if available (cumulative, may include more than 30 days)
  // Option 2: Calculate based on current reward rate and user's share over 30 days
  let userEarnings = propUserEarnings;
  if (userEarnings === undefined && userStats && stakingStats) {
    const earnedRewards = parseFloat(userStats.earnedRewards);
    const rewardRate = parseFloat(stakingStats.rewardRate); // USDC per second
    
    // Calculate estimated 30-day earnings based on current reward rate and user share
    const secondsIn30Days = 30 * 24 * 60 * 60;
    const totalRewards30Days = rewardRate * secondsIn30Days;
    const estimatedEarnings30Days = (userShare / 100) * totalRewards30Days;
    
    // Use the higher of earnedRewards or estimated earnings (earnedRewards might be more accurate if user has been staking)
    // But cap it to a reasonable estimate if earnedRewards seems too high (might be cumulative over longer period)
    if (earnedRewards > 0 && earnedRewards <= estimatedEarnings30Days * 2) {
      // If earnedRewards is reasonable (not more than 2x our estimate), use it
      userEarnings = earnedRewards;
    } else if (estimatedEarnings30Days > 0) {
      // Otherwise use our calculated estimate
      userEarnings = estimatedEarnings30Days;
    } else {
      userEarnings = 0;
    }
  } else if (userEarnings === undefined) {
    userEarnings = 0;
  }

  const stakerAmount = (totalFees * stakerShare) / 100;
  const referrerAmount = (totalFees * referrerShare) / 100;
  const treasuryAmount = (totalFees * treasuryShare) / 100;

  // Loading skeleton
  if (isLoading && useDynamicData) {
    return (
      <div className="card p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold">Protocol Revenue</h3>
          <span className="px-3 py-1 rounded-full bg-accent/10 text-accent text-sm font-medium">
            Last {period}
          </span>
        </div>

        {/* Loading skeleton */}
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-accent/10 to-accent2/10 rounded-xl p-6 mb-6">
            <div className="h-4 w-32 bg-surface-active rounded mb-2 animate-pulse" />
            <div className="h-12 w-48 bg-surface-active rounded animate-pulse" />
          </div>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="h-4 w-32 bg-surface-active rounded animate-pulse" />
                <div className="h-4 w-24 bg-surface-active rounded animate-pulse" />
              </div>
            ))}
          </div>
          <div className="border-t border-border my-6" />
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="h-4 w-32 bg-surface-active rounded animate-pulse" />
                <div className="h-4 w-24 bg-surface-active rounded animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold">Protocol Revenue</h3>
        <span className="px-3 py-1 rounded-full bg-accent/10 text-accent text-sm font-medium">
          Last {period}
        </span>
      </div>

      {/* Error message */}
      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Total Fees */}
      <div className="bg-gradient-to-r from-accent/10 to-accent2/10 rounded-xl p-6 mb-6">
        <p className="text-sm text-muted mb-1">Total Fees Collected</p>
        <p className="text-4xl font-bold">
          ${totalFees.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      </div>

      {/* Distribution Breakdown */}
      <div className="space-y-4 mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-400" />
            <span className="text-muted">To Stakers ({stakerShare}%)</span>
          </div>
          <span className="font-semibold text-emerald-400">
            ${stakerAmount.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-amber-400" />
            <span className="text-muted">To Referrers ({referrerShare}%)</span>
          </div>
          <span className="font-semibold text-amber-400">
            ${referrerAmount.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-blue-400" />
            <span className="text-muted">To Treasury ({treasuryShare}%)</span>
          </div>
          <span className="font-semibold">
            ${treasuryAmount.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border my-6" />

      {/* Staking Stats */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-muted">Total Staked</span>
          <span className="font-semibold">
            {totalStaked >= 1000000
              ? `${(totalStaked / 1000000).toFixed(1)}M $ATLAS`
              : totalStaked >= 1000
              ? `${(totalStaked / 1000).toFixed(1)}K $ATLAS`
              : `${totalStaked.toLocaleString(undefined, { maximumFractionDigits: 2 })} $ATLAS`}
          </span>
        </div>
        {isConnectedStrict && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-muted">Your Share</span>
              <span className="font-semibold text-accent">
                {userShare > 0 ? `${userShare.toFixed(2)}%` : "0.00%"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Your {period} Earnings</span>
              <span className="font-bold text-xl text-accent">
                ${userEarnings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </>
        )}
        {!isConnectedStrict && (
          <div className="text-center py-2">
            <p className="text-sm text-muted">Connect your wallet to see your share and earnings</p>
          </div>
        )}
      </div>
    </div>
  );
}
