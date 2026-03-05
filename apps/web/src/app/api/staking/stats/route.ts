import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";
import { getProvider } from "@/lib/dhedge-readonly";

export const dynamic = "force-dynamic";

const STAKING_REWARDS_ABI = [
  "function totalSupply() external view returns (uint256)",
  "function rewardRate() external view returns (uint256)",
  "function rewardsDuration() external view returns (uint256)",
  "function lockDuration() external view returns (uint256)",
  "function periodFinish() external view returns (uint256)",
  "function rewardPerToken() external view returns (uint256)",
];

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const networkParam = searchParams.get("network");

    const chainId = resolveChainId(networkParam);
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        {
          status: "fail",
          msg: `Unsupported chain ID: ${chainId}`,
        },
        { status: 400 },
      );
    }

    const networkConfig = resolveNetworkConfig(networkParam);
    const stakingAddress = networkConfig.stakingRewardsAddress;
    const stakingTokenAddress = networkConfig.stakingTokenAddress;
    const usdcAddress = networkConfig.usdcAddress;

    if (!stakingTokenAddress) {
      return NextResponse.json(
        {
          status: "fail",
          msg: "Staking token not configured for this network",
        },
        { status: 503 },
      );
    }

    const provider = getProvider(chainId);
    // If staking contract is not deployed, return default values
    let totalSupply = ethers.BigNumber.from(0);
    let rewardRate = ethers.BigNumber.from(0);
    let rewardsDuration = ethers.BigNumber.from(604800); // 7 days default
    let lockDuration = ethers.BigNumber.from(259200); // 3 days default
    let periodFinish = ethers.BigNumber.from(0);

    if (stakingAddress) {
      const stakingContract = new ethers.Contract(stakingAddress, STAKING_REWARDS_ABI, provider);

      [totalSupply, rewardRate, rewardsDuration, lockDuration, periodFinish] = await Promise.all([
        stakingContract.totalSupply().catch(() => ethers.BigNumber.from(0)),
        stakingContract.rewardRate().catch(() => ethers.BigNumber.from(0)),
        stakingContract.rewardsDuration().catch(() => ethers.BigNumber.from(604800)),
        stakingContract.lockDuration().catch(() => ethers.BigNumber.from(259200)),
        stakingContract.periodFinish().catch(() => ethers.BigNumber.from(0)),
      ]);
    }

    // Calculate APY
    let estimatedApy = 0;
    if (!totalSupply.isZero()) {
      const secondsPerYear = ethers.BigNumber.from(365 * 24 * 60 * 60);
      const annualRewards = rewardRate.mul(secondsPerYear);
      // Assuming USDC (6 decimals) rewards and ATLAS (18 decimals) staking
      // Use formatUnits to safely convert BigNumbers to avoid overflow
      const annualRewardsUsd = parseFloat(ethers.utils.formatUnits(annualRewards, 6));
      const totalStakedTokens = parseFloat(ethers.utils.formatEther(totalSupply));
      if (totalStakedTokens > 0) {
        estimatedApy = (annualRewardsUsd / totalStakedTokens) * 100;
      }
    }

    const now = Math.floor(Date.now() / 1000);
    const periodActive = Number(periodFinish) > now;

    return NextResponse.json({
      status: "ok",
      data: {
        totalStaked: ethers.utils.formatEther(totalSupply),
        totalStakedWei: totalSupply.toString(),
        rewardRate: ethers.utils.formatUnits(rewardRate, 6),
        rewardRateWei: rewardRate.toString(),
        rewardsDuration: Number(rewardsDuration),
        lockDuration: Number(lockDuration),
        periodFinish: Number(periodFinish),
        periodActive,
        estimatedApy: estimatedApy.toFixed(2),
        stakingToken: stakingTokenAddress,
        rewardsToken: usdcAddress || undefined,
        contractAddress: stakingAddress || undefined,
      },
    });
  } catch (error) {
    console.error("Error fetching staking stats:", error);
    return NextResponse.json(
      {
        status: "fail",
        msg: error instanceof Error ? error.message : "Failed to fetch staking stats",
      },
      { status: 500 },
    );
  }
}
