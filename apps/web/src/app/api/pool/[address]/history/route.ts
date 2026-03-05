import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getDhedgeReadOnly, getProvider, getServerProvider } from "@/lib/dhedge-readonly";
import { formatUnits } from "ethers/lib/utils";
import { fetchPriceUSD } from "@/lib/prices";
import { resolveChainId, isSupportedChainId } from "@/lib/network-utils";
import { getBlockLookback, queryFilterChunked } from "@/lib/chain-blocks";

const upstreamBase = process.env.ALGO_ENGINE_API_URL ?? process.env.NEXT_PUBLIC_API_URL;
const isUpstreamEnabled = (base: string | undefined): base is string =>
  Boolean(base && !base.startsWith("/"));

// Try fetching history from the atlas-api backend (fast, pre-indexed)
const fetchUpstreamHistory = async (
  address: string,
): Promise<{ timestamp: number; sharePrice: number; tvl: number }[] | null> => {
  if (!isUpstreamEnabled(upstreamBase)) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const normalized = upstreamBase!.endsWith("/") ? upstreamBase!.slice(0, -1) : upstreamBase;
    const res = await fetch(`${normalized}/api/pool/${address}/history`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const payload = await res.json();
    const items = payload?.data ?? payload?.history;
    if (!Array.isArray(items) || items.length === 0) return null;
    const cleaned = items
      .map((p: any) => ({
        timestamp: typeof p.timestamp === "number" ? p.timestamp : Number(p.timestamp),
        sharePrice: Number(p.sharePrice),
        tvl: Number(p.tvl),
      }))
      .filter((p: any) => Number.isFinite(p.timestamp) && Number.isFinite(p.sharePrice))
      .map((p: any) => ({
        // Normalize seconds -> ms
        timestamp: p.timestamp < 10_000_000_000 ? p.timestamp * 1000 : p.timestamp,
        sharePrice: p.sharePrice,
        tvl: Number.isFinite(p.tvl) ? p.tvl : 0,
      }))
      .filter((p: any) => p.sharePrice > 0)
      // Drop placeholder rows: upstream sometimes emits rows with tvl=0 and a near-1
      // share price that would create fake negative returns.
      .filter((p: any) => !(p.tvl <= 0 && p.sharePrice >= 0.9 && p.sharePrice <= 1.1))
      .sort((a: any, b: any) => a.timestamp - b.timestamp);
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
};

const ERC20_ABI = ["function totalSupply() view returns (uint256)"];

const POOL_LOGIC_ABI = [
  "function tokenPrice() view returns (uint256)",
  "function poolManagerLogic() view returns (address)",
  "event Deposit(address fundAddress,address investor,address assetDeposited,uint256 amountDeposited,uint256 valueDeposited,uint256 fundTokensReceived,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
];

const computeTvl = async (composition: any[], chainId: number): Promise<number> => {
  let total = 0;
  for (const item of composition) {
    try {
      const balanceValue = (item.balance as any)?._hex || (item.balance as any)?.hex || item.balance;
      const balance = BigInt(balanceValue);
      const decimals = (item as any).decimals || 18;
      const balanceFormatted = Number(formatUnits(balance, decimals));
      const price = await fetchPriceUSD(item.asset, chainId);
      total += balanceFormatted * (price || 0);
    } catch (e) {
      continue;
    }
  }
  return total;
};

const getSharePrice = async (poolAddress: string, chainId: number): Promise<number> => {
  try {
    const provider = getServerProvider(chainId);
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const tokenPriceWei = await poolContract.tokenPrice();
    const tokenPrice = Number(ethers.utils.formatEther(tokenPriceWei));
    if (tokenPrice > 0) return tokenPrice;
  } catch {
    // Fall through
  }
  return 1;
};

const MANAGER_ABI = ["function totalFundValue() view returns (uint256)"];

const getTvl = async (poolAddress: string, chainId: number): Promise<number> => {
  try {
    const provider = getServerProvider(chainId);
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    // totalFundValue lives on the PoolManagerLogic contract
    const managerLogicAddress = await poolContract.poolManagerLogic();
    if (!managerLogicAddress || managerLogicAddress === ethers.constants.AddressZero) return 0;
    const managerContract = new ethers.Contract(managerLogicAddress, MANAGER_ABI, provider);
    const totalFundValue = await managerContract.totalFundValue();
    return Number(ethers.utils.formatEther(totalFundValue));
  } catch {
    return 0;
  }
};

type HistoricalPoint = {
  timestamp: number;
  sharePrice: number;
  tvl: number;
};

// Query Deposit events to derive historical data points (on-chain fallback)
const getHistoricalDataFromEvents = async (
  poolAddress: string,
  chainId: number,
): Promise<HistoricalPoint[]> => {
  try {
    const provider = getServerProvider(chainId);
    const contract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    const lookback = getBlockLookback(chainId, 45);
    const fromBlock = Math.max(0, currentBlock - lookback);

    const depositFilter = contract.filters.Deposit();
    const events = await queryFilterChunked(contract, depositFilter, fromBlock, currentBlock, chainId);

    const points: HistoricalPoint[] = [];

    for (const event of events) {
      try {
        const args = event.args;
        if (!args) continue;
        const fundValue = args.fundValue;
        const totalSupply = args.totalSupply;
        const eventTime = args.time;
        if (fundValue && totalSupply && totalSupply.gt(0)) {
          const sharePrice =
            Number(ethers.utils.formatEther(fundValue)) / Number(ethers.utils.formatEther(totalSupply));
          const tvl = Number(ethers.utils.formatEther(fundValue));
          const timestamp = eventTime ? Number(eventTime) * 1000 : Date.now();
          points.push({ timestamp, sharePrice, tvl });
        }
      } catch {
        continue;
      }
    }

    points.sort((a, b) => a.timestamp - b.timestamp);
    return points;
  } catch {
    return [];
  }
};

// Build daily points from sparse data
const interpolateToDailyPoints = (
  historicalPoints: HistoricalPoint[],
  currentSharePrice: number,
  currentTvl: number,
  days: number = 30,
): HistoricalPoint[] => {
  const now = Date.now();
  const result: HistoricalPoint[] = [];

  if (historicalPoints.length === 0) return result;

  for (let i = days - 1; i >= 0; i--) {
    const dayEnd = now - i * 24 * 60 * 60 * 1000;
    let dayPrice = currentSharePrice;
    let dayTvl = currentTvl;

    for (const point of historicalPoints) {
      if (point.timestamp <= dayEnd) {
        dayPrice = point.sharePrice;
        dayTvl = point.tvl;
      }
    }

    result.push({ timestamp: dayEnd, sharePrice: dayPrice, tvl: dayTvl });
  }

  if (result.length > 0) {
    result[result.length - 1].sharePrice = currentSharePrice;
    result[result.length - 1].tvl = currentTvl;
  }

  return result;
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  try {
    const { address } = await params;
    const networkParam = request.nextUrl.searchParams.get("network");
    const chainId = resolveChainId(networkParam);
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        { status: "fail", msg: "Supported networks: Base (8453) and Arbitrum (42161)" },
        { status: 400 },
      );
    }

    const poolAddress = address;

    // 1. Get current on-chain share price + TVL (fast, single contract calls)
    const [sharePrice, tvl] = await Promise.all([getSharePrice(poolAddress, chainId), getTvl(poolAddress, chainId)]);

    // 2. Try atlas-api backend for historical data (fast, pre-indexed)
    const upstreamHistory = await fetchUpstreamHistory(poolAddress);
    if (upstreamHistory && upstreamHistory.length > 0) {
      // If upstream is emitting invalid TVL rows (tvl=0) but on-chain TVL is non-trivial,
      // treat it as unreliable and fall back to on-chain events.
      const invalidTvlCount = upstreamHistory.filter((p) => !(p.tvl > 0)).length;
      const invalidRatio = invalidTvlCount / upstreamHistory.length;
      const hasNonTrivialOnchainTvl = tvl > 0.5; // ignore tiny dust vaults
      const isUpstreamUnreliable = hasNonTrivialOnchainTvl && invalidRatio >= 0.25;

      if (!isUpstreamUnreliable) {
      // Use upstream data, but ensure the latest point reflects current on-chain values
      const history = interpolateToDailyPoints(upstreamHistory, sharePrice, tvl, 30);
      return NextResponse.json({
        status: "success",
        history,
        dataPointsFromEvents: upstreamHistory.length,
        hasSyntheticData: false,
        interpolationMode: "backend",
      });
      }
    }

    // 3. Fallback: on-chain Deposit event queries
    const historicalPoints = await getHistoricalDataFromEvents(poolAddress, chainId);
    const history = interpolateToDailyPoints(historicalPoints, sharePrice, tvl, 30);

    return NextResponse.json({
      status: "success",
      history,
      dataPointsFromEvents: historicalPoints.length,
      hasSyntheticData: false,
      interpolationMode: historicalPoints.length > 0 ? "event-interpolated" : "none",
    });
  } catch (err: any) {
    return NextResponse.json({ status: "fail", msg: err?.message || err }, { status: 400 });
  }
}
