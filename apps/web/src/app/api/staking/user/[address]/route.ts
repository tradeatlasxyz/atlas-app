import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";
import { getProvider } from "@/lib/dhedge-readonly";

export const dynamic = "force-dynamic";

const STAKING_REWARDS_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function earned(address account) external view returns (uint256)",
  "function lockEnd(address account) external view returns (uint256)",
  "function canWithdraw(address account) external view returns (bool)",
  "function totalSupply() external view returns (uint256)",
];

const ERC20_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];

export async function GET(request: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  try {
    const { address } = await params;
    const { searchParams } = new URL(request.url);
    const networkParam = searchParams.get("network");

    // Validate address
    if (!ethers.utils.isAddress(address)) {
      return NextResponse.json(
        {
          status: "fail",
          msg: "Invalid address format",
        },
        { status: 400 },
      );
    }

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

    if (!stakingTokenAddress) {
      return NextResponse.json(
        {
          status: "fail",
          msg: "Staking token not configured for this network",
        },
        { status: 503 },
      );
    }

    // If staking contract is not deployed, we can still return token balance
    const provider = getProvider(chainId);
    const stakingToken = new ethers.Contract(stakingTokenAddress, ERC20_ABI, provider);

    // Get token balance (always available)
    const tokenBalance = await stakingToken.balanceOf(address);

    // If staking contract is deployed, get staking data
    let stakedBalance = ethers.BigNumber.from(0);
    let earnedRewards = ethers.BigNumber.from(0);
    let lockEndTime = ethers.BigNumber.from(0);
    let canWithdraw = true;
    let totalSupply = ethers.BigNumber.from(0);
    let tokenAllowance = ethers.BigNumber.from(0);

    if (stakingAddress) {
      const stakingContract = new ethers.Contract(stakingAddress, STAKING_REWARDS_ABI, provider);

      [stakedBalance, earnedRewards, lockEndTime, canWithdraw, totalSupply, tokenAllowance] = await Promise.all([
        stakingContract.balanceOf(address).catch(() => ethers.BigNumber.from(0)),
        stakingContract.earned(address).catch(() => ethers.BigNumber.from(0)),
        stakingContract.lockEnd(address).catch(() => ethers.BigNumber.from(0)),
        stakingContract.canWithdraw(address).catch(() => true),
        stakingContract.totalSupply().catch(() => ethers.BigNumber.from(0)),
        stakingToken.allowance(address, stakingAddress).catch(() => ethers.BigNumber.from(0)),
      ]);
    }

    // Calculate share of pool
    // Use formatEther to safely convert BigNumbers to avoid overflow
    let shareOfPool = 0;
    if (!totalSupply.isZero() && !stakedBalance.isZero()) {
      const stakedFloat = parseFloat(ethers.utils.formatEther(stakedBalance));
      const totalFloat = parseFloat(ethers.utils.formatEther(totalSupply));
      if (totalFloat > 0) {
        shareOfPool = (stakedFloat / totalFloat) * 100;
      }
    }

    return NextResponse.json({
      status: "ok",
      data: {
        address,
        stakedBalance: ethers.utils.formatEther(stakedBalance),
        stakedBalanceWei: stakedBalance.toString(),
        earnedRewards: ethers.utils.formatUnits(earnedRewards, 6), // USDC has 6 decimals
        earnedRewardsWei: earnedRewards.toString(),
        lockEndTime: Number(lockEndTime),
        canWithdraw,
        shareOfPool: shareOfPool.toFixed(4),
        stakingTokenBalance: ethers.utils.formatEther(tokenBalance),
        stakingTokenBalanceWei: tokenBalance.toString(),
        stakingTokenAllowance: ethers.utils.formatEther(tokenAllowance),
        stakingTokenAllowanceWei: tokenAllowance.toString(),
      },
    });
  } catch (error) {
    console.error("Error fetching user staking data:", error);
    return NextResponse.json(
      {
        status: "fail",
        msg: error instanceof Error ? error.message : "Failed to fetch user data",
      },
      { status: 500 },
    );
  }
}
