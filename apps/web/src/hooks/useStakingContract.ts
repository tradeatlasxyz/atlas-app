"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import { useChainId } from "wagmi";
import { getNetworkConfig } from "@/config/networks";

// Staking contract ABI (minimal interface)
const STAKING_REWARDS_ABI = [
  // Read functions
  "function totalSupply() external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function earned(address account) external view returns (uint256)",
  "function lockEnd(address account) external view returns (uint256)",
  "function canWithdraw(address account) external view returns (bool)",
  "function rewardPerToken() external view returns (uint256)",
  "function rewardRate() external view returns (uint256)",
  "function rewardsDuration() external view returns (uint256)",
  "function lockDuration() external view returns (uint256)",
  "function periodFinish() external view returns (uint256)",
  "function stakingToken() external view returns (address)",
  "function rewardsToken() external view returns (address)",
  // Write functions
  "function stake(uint256 amount) external",
  "function withdraw(uint256 amount) external",
  "function getReward() external",
  "function exit() external",
  // Events
  "event Staked(address indexed user, uint256 amount)",
  "event Withdrawn(address indexed user, uint256 amount)",
  "event RewardPaid(address indexed user, uint256 reward)",
];

const ERC20_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function decimals() external view returns (uint8)",
  "function symbol() external view returns (string)",
];

export interface StakingStats {
  // Global stats
  totalStaked: string;
  rewardRate: string;
  rewardsDuration: number;
  lockDuration: number;
  periodFinish: number;
  estimatedApy: string;

  // User stats
  stakedBalance: string;
  earnedRewards: string;
  lockEndTime: number;
  canWithdraw: boolean;
  stakingTokenBalance: string;
  stakingTokenAllowance: string;
}

export interface UseStakingContractResult {
  stats: StakingStats | null;
  isLoading: boolean;
  error: string | null;
  chainId: number;
  walletChainId: number;
  stakingRewardsAddress?: string;
  stakingTokenAddress?: string;
  isStakingDeployed: boolean;
  needsNetworkSwitch: boolean;

  // Actions
  stake: (amount: string) => Promise<string | null>;
  withdraw: (amount: string) => Promise<string | null>;
  claimRewards: () => Promise<string | null>;
  exit: () => Promise<string | null>;
  approve: (amount: string) => Promise<string | null>;
  refresh: () => Promise<void>;
}

const defaultStats: StakingStats = {
  totalStaked: "0",
  rewardRate: "0",
  rewardsDuration: 604800,
  lockDuration: 259200,
  periodFinish: 0,
  estimatedApy: "0",
  stakedBalance: "0",
  earnedRewards: "0",
  lockEndTime: 0,
  canWithdraw: true,
  stakingTokenBalance: "0",
  stakingTokenAllowance: "0",
};

export function useStakingContract(
  userAddress: string | null,
  signer: ethers.Signer | null,
  targetChainId?: number,
): UseStakingContractResult {
  const [stats, setStats] = useState<StakingStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const walletChainId = useChainId();
  const chainId = targetChainId ?? walletChainId;
  const networkConfig = getNetworkConfig(chainId);
  const stakingAddress = networkConfig?.stakingRewardsAddress;
  const stakingTokenAddress = networkConfig?.stakingTokenAddress;
  const isConfigured = Boolean(stakingTokenAddress);
  const isStakingDeployed = Boolean(stakingTokenAddress && stakingAddress);
  const needsNetworkSwitch = Boolean(userAddress && targetChainId && walletChainId !== targetChainId);

  // Reads are done via Next.js API routes (server-side provider + caching),
  // to avoid client-side RPC rate limiting / FallbackProvider quorum failures.
  const fetchJson = useCallback(async (url: string) => {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return (await res.json()) as any;
  }, []);

  // Fetch stats
  const refresh = useCallback(async () => {
    if (inFlightRef.current) return;
    if (!isConfigured) {
      setStats(defaultStats);
      return;
    }

    inFlightRef.current = true;
    // Only show a "loading" state on the initial fetch; avoid flicker on background refresh.
    setIsLoading((prev) => prev || stats === null);
    setError(null);

    try {
      const globalResp = await fetchJson(`/api/staking/stats?network=${chainId}`);
      const global = globalResp?.data;

      let user: any | null = null;
      if (userAddress) {
        try {
          user = (await fetchJson(`/api/staking/user/${userAddress}?network=${chainId}`))?.data ?? null;
        } catch {
          // Keep prior user stats if user fetch fails transiently
          user = null;
        }
      }

      setStats((prev) => ({
        totalStaked: global?.totalStaked ?? prev?.totalStaked ?? "0",
        rewardRate: global?.rewardRate ?? prev?.rewardRate ?? "0",
        rewardsDuration: Number(global?.rewardsDuration ?? prev?.rewardsDuration ?? defaultStats.rewardsDuration),
        lockDuration: Number(global?.lockDuration ?? prev?.lockDuration ?? defaultStats.lockDuration),
        periodFinish: Number(global?.periodFinish ?? prev?.periodFinish ?? 0),
        estimatedApy: global?.estimatedApy ?? prev?.estimatedApy ?? "0",
        stakedBalance: user?.stakedBalance ?? prev?.stakedBalance ?? "0",
        earnedRewards: user?.earnedRewards ?? prev?.earnedRewards ?? "0",
        lockEndTime: Number(user?.lockEndTime ?? prev?.lockEndTime ?? 0),
        canWithdraw: Boolean(user?.canWithdraw ?? prev?.canWithdraw ?? true),
        stakingTokenBalance: user?.stakingTokenBalance ?? prev?.stakingTokenBalance ?? "0",
        stakingTokenAllowance: user?.stakingTokenAllowance ?? prev?.stakingTokenAllowance ?? "0",
      }));
    } catch (err) {
      console.error("Error fetching staking stats:", err);
      const msg = err instanceof Error ? err.message : "Failed to fetch staking data";
      // Surface a friendlier message for common RPC throttling symptoms
      setError(
        msg.includes("429") || msg.toLowerCase().includes("rate")
          ? "RPC rate limited. Retrying automatically—please wait a moment."
          : msg,
      );
      // Don't wipe out previously rendered stats on transient failures (prevents flicker).
      setStats((prev) => prev ?? defaultStats);
    } finally {
      setIsLoading(false);
      inFlightRef.current = false;
    }
  }, [fetchJson, isConfigured, stats, userAddress, chainId]);

  // Stake tokens
  const stake = useCallback(
    async (amount: string): Promise<string | null> => {
      if (!signer) {
        throw new Error("Wallet not connected");
      }
      if (needsNetworkSwitch) {
        throw new Error(`Wrong network. Please switch your wallet to chainId ${chainId} to stake.`);
      }
      if (!stakingAddress) {
        throw new Error("Staking is not yet available on this network. Please check back soon.");
      }

      const stakingContract = new ethers.Contract(stakingAddress, STAKING_REWARDS_ABI, signer);

      const amountWei = ethers.utils.parseEther(amount);
      const tx = await stakingContract.stake(amountWei);
      const receipt = await tx.wait();

      await refresh();
      return receipt?.hash || null;
    },
    [signer, stakingAddress, refresh, needsNetworkSwitch, chainId],
  );

  // Withdraw tokens
  const withdraw = useCallback(
    async (amount: string): Promise<string | null> => {
      if (!signer) {
        throw new Error("Wallet not connected");
      }
      if (needsNetworkSwitch) {
        throw new Error(`Wrong network. Please switch your wallet to chainId ${chainId} to withdraw.`);
      }
      if (!stakingAddress) {
        throw new Error("Staking is not yet available on this network. Please check back soon.");
      }

      const stakingContract = new ethers.Contract(stakingAddress, STAKING_REWARDS_ABI, signer);

      const amountWei = ethers.utils.parseEther(amount);
      const tx = await stakingContract.withdraw(amountWei);
      const receipt = await tx.wait();

      await refresh();
      return receipt?.hash || null;
    },
    [signer, stakingAddress, refresh, needsNetworkSwitch, chainId],
  );

  // Claim rewards
  const claimRewards = useCallback(async (): Promise<string | null> => {
    if (!signer) {
      throw new Error("Wallet not connected");
    }
    if (needsNetworkSwitch) {
      throw new Error(`Wrong network. Please switch your wallet to chainId ${chainId} to claim.`);
    }
    if (!stakingAddress) {
      throw new Error("Staking is not yet available on this network. Please check back soon.");
    }

    const stakingContract = new ethers.Contract(stakingAddress, STAKING_REWARDS_ABI, signer);

    const tx = await stakingContract.getReward();
    const receipt = await tx.wait();

    await refresh();
    return receipt?.hash || null;
  }, [signer, stakingAddress, refresh, needsNetworkSwitch, chainId]);

  // Exit (withdraw all + claim)
  const exit = useCallback(async (): Promise<string | null> => {
    if (!signer) {
      throw new Error("Wallet not connected");
    }
    if (needsNetworkSwitch) {
      throw new Error(`Wrong network. Please switch your wallet to chainId ${chainId} to exit.`);
    }
    if (!stakingAddress) {
      throw new Error("Staking is not yet available on this network. Please check back soon.");
    }

    const stakingContract = new ethers.Contract(stakingAddress, STAKING_REWARDS_ABI, signer);

    const tx = await stakingContract.exit();
    const receipt = await tx.wait();

    await refresh();
    return receipt?.hash || null;
  }, [signer, stakingAddress, refresh, needsNetworkSwitch, chainId]);

  // Approve staking token
  const approve = useCallback(
    async (amount: string): Promise<string | null> => {
      if (!signer) {
        throw new Error("Wallet not connected");
      }
      if (needsNetworkSwitch) {
        throw new Error(`Wrong network. Please switch your wallet to chainId ${chainId} to approve.`);
      }
      if (!stakingAddress || !stakingTokenAddress) {
        throw new Error("Staking is not yet available on this network. Please check back soon.");
      }

      const stakingToken = new ethers.Contract(stakingTokenAddress, ERC20_ABI, signer);

      const amountWei = ethers.utils.parseEther(amount);
      const tx = await stakingToken.approve(stakingAddress, amountWei);
      const receipt = await tx.wait();

      await refresh();
      return receipt?.hash || null;
    },
    [signer, stakingAddress, stakingTokenAddress, refresh, needsNetworkSwitch, chainId],
  );

  return {
    stats,
    isLoading,
    error,
    chainId,
    walletChainId,
    stakingRewardsAddress: stakingAddress,
    stakingTokenAddress,
    isStakingDeployed,
    needsNetworkSwitch,
    stake,
    withdraw,
    claimRewards,
    exit,
    approve,
    refresh,
  };
}
