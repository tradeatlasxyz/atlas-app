import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getServerProvider } from "@/lib/dhedge-readonly";
import { formatUnits } from "ethers/lib/utils";
import { resolveChainId, isSupportedChainId } from "@/lib/network-utils";
import { getBlockLookback, queryFilterChunked } from "@/lib/chain-blocks";

const ERC20_ABI = [
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

const POOL_LOGIC_ABI = [
  "function tokenPrice() view returns (uint256)",
  "function totalFundValue() view returns (uint256)",
  "event Deposit(address fundAddress,address investor,address assetDeposited,uint256 amountDeposited,uint256 valueDeposited,uint256 fundTokensReceived,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
  "event Withdrawal(address fundAddress,address investor,uint256 valueWithdrawn,uint256 fundTokensWithdrawn,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
];

interface Depositor {
  address: string;
  balance: string;
  balanceFormatted: number;
  valueUsd: number;
  label?: string;
}

// Get share price from on-chain tokenPrice()
const getSharePrice = async (poolAddress: string, provider: ethers.providers.Provider): Promise<number> => {
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const tokenPriceWei = await poolContract.tokenPrice();
    const tokenPrice = Number(ethers.utils.formatEther(tokenPriceWei));
    if (tokenPrice > 0) return tokenPrice;
  } catch {
    // Fall through
  }

  // Fallback: totalFundValue / totalSupply
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const erc20 = new ethers.Contract(poolAddress, ERC20_ABI, provider);
    const [fundValue, supply] = await Promise.all([poolContract.totalFundValue(), erc20.totalSupply()]);
    if (supply.gt(0)) {
      return Number(ethers.utils.formatEther(fundValue)) / Number(ethers.utils.formatEther(supply));
    }
  } catch {
    // Fall through
  }

  return 1;
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  try {
    const { address: poolAddress } = await params;
    const networkParam = request.nextUrl.searchParams.get("network");
    const chainId = resolveChainId(networkParam);
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        { status: "fail", msg: "Supported networks: Base (8453) and Arbitrum (42161)" },
        { status: 400 },
      );
    }
    // Use fast single-URL provider for event queries (avoids FallbackProvider overhead)
    const serverProvider = getServerProvider(chainId);
    const erc20 = new ethers.Contract(poolAddress, ERC20_ABI, serverProvider);
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, serverProvider);

    const decimals = await erc20.decimals().catch(() => 18);

    // Use Deposit/Withdrawal events (fewer events than Transfer) to discover investor addresses
    const currentBlock = await serverProvider.getBlockNumber();
    const fromBlock = Math.max(0, currentBlock - getBlockLookback(chainId, 45));

    const [depositEvents, withdrawalEvents] = await Promise.all([
      queryFilterChunked(poolContract, poolContract.filters.Deposit(), fromBlock, currentBlock, chainId),
      queryFilterChunked(poolContract, poolContract.filters.Withdrawal(), fromBlock, currentBlock, chainId),
    ]);

    // Collect unique investor addresses from Deposit/Withdrawal events
    const addressSet = new Set<string>();
    for (const event of depositEvents) {
      if (event.args?.investor) addressSet.add(event.args.investor.toLowerCase());
    }
    for (const event of withdrawalEvents) {
      if (event.args?.investor) addressSet.add(event.args.investor.toLowerCase());
    }

    // Get balances for each address
    const addresses = Array.from(addressSet);
    const balancePromises = addresses.map(async (addr) => {
      try {
        const balance = await erc20.balanceOf(addr);
        return { address: addr, balance };
      } catch {
        return { address: addr, balance: ethers.BigNumber.from(0) };
      }
    });

    const [balances, sharePrice] = await Promise.all([Promise.all(balancePromises), getSharePrice(poolAddress, serverProvider)]);

    const depositors: Depositor[] = balances
      .filter((b) => b.balance.gt(0))
      .map((b) => {
        const balanceFormatted = Number(formatUnits(b.balance, decimals));
        return {
          address: b.address,
          balance: b.balance.toString(),
          balanceFormatted,
          valueUsd: balanceFormatted * sharePrice,
        };
      })
      .sort((a, b) => b.balanceFormatted - a.balanceFormatted);

    return NextResponse.json({
      status: "success",
      poolAddress,
      totalDepositors: depositors.length,
      depositors,
    });
  } catch (err: any) {
    return NextResponse.json({ status: "fail", msg: err?.message || err }, { status: 400 });
  }
}
