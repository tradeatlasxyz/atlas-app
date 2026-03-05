import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getDhedgeReadOnly, getServerProvider } from "@/lib/dhedge-readonly";
import { formatUnits } from "ethers/lib/utils";
import { fetchPriceUSD } from "@/lib/prices";
import { resolveChainId, isSupportedChainId } from "@/lib/network-utils";
import {
  getHistoricalPrices,
  findPriceAtTimestamp,
  calculateRiskMetrics,
  type HistoricalPrice,
} from "@/lib/historical-prices";

const upstreamBase = process.env.ALGO_ENGINE_API_URL ?? process.env.NEXT_PUBLIC_API_URL;
const isUpstreamEnabled = (base: string | undefined): base is string =>
  Boolean(base && !base.startsWith("/"));

// Fetch history from atlas-api and convert to HistoricalPrice format
const fetchUpstreamHistoricalPrices = async (address: string): Promise<HistoricalPrice[] | null> => {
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
        price: p.sharePrice,
        // Preserve tvl signal for filtering; these are not required by downstream math
        fundValue: Number.isFinite(p.tvl) ? p.tvl : 0,
        totalSupply: 0,
      }))
      .filter((p: any) => p.price > 0)
      // Drop placeholder rows: upstream sometimes emits rows with tvl=0 and a near-1
      // share price that would create fake negative returns.
      .filter((p: any) => !(p.fundValue <= 0 && p.price >= 0.9 && p.price <= 1.1))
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
  "function poolManagerLogic() view returns (address)",
  "function tokenPrice() view returns (uint256)",
  "function totalFundValue() view returns (uint256)",
];

const MANAGER_ABI = [
  "function manager() view returns (address)",
  "function trader() view returns (address)",
  "function getFee() view returns (uint256, uint256, uint256, uint256, uint256)",
  "function totalFundValue() view returns (uint256)",
];

const withTimeout = async <T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timeoutId = setTimeout(() => resolve(fallback), ms);
  });
  const result = await Promise.race([promise, timeout]);
  if (timeoutId) {
    clearTimeout(timeoutId);
  }
  return result;
};

// Helper to compute TVL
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

// Helper to get share price - use on-chain tokenPrice() first, fallback to computed
const getSharePrice = async (
  poolAddress: string,
  composition: any[],
  provider: ethers.providers.Provider,
  chainId: number,
): Promise<number> => {
  // First, try to get tokenPrice directly from the contract (most accurate)
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const tokenPriceWei = await poolContract.tokenPrice();
    const tokenPrice = Number(ethers.utils.formatEther(tokenPriceWei));
    if (tokenPrice > 0) {
      return tokenPrice;
    }
  } catch {
    // tokenPrice() failed, try computed fallback
  }

  // Fallback: compute from TVL / totalSupply
  try {
    const contract = new ethers.Contract(poolAddress, ERC20_ABI, provider);
    const totalSupply = await contract.totalSupply();
    const tvl = await computeTvl(composition, chainId);
    if (totalSupply.gt(0) && tvl > 0) {
      return tvl / Number(ethers.utils.formatEther(totalSupply));
    }
    return 1;
  } catch {
    return 1;
  }
};

// Helper to get manager and trader
const getManagerAndTrader = async (
  poolAddress: string,
  provider: ethers.providers.Provider,
): Promise<{ manager: string; trader: string }> => {
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const managerLogicAddress = await poolContract.poolManagerLogic();

    if (!managerLogicAddress || managerLogicAddress === ethers.constants.AddressZero) {
      return { manager: ethers.constants.AddressZero, trader: ethers.constants.AddressZero };
    }

    const managerContract = new ethers.Contract(managerLogicAddress, MANAGER_ABI, provider);
    const [manager, trader] = await Promise.all([
      managerContract.manager().catch(() => ethers.constants.AddressZero),
      managerContract.trader().catch(() => ethers.constants.AddressZero),
    ]);

    return { manager, trader };
  } catch (e) {
    return { manager: ethers.constants.AddressZero, trader: ethers.constants.AddressZero };
  }
};

// Helper to get pool fees
const getPoolFees = async (
  poolAddress: string,
  provider: ethers.providers.Provider,
): Promise<{ performanceFee: number; exitCooldown: number }> => {
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const managerLogicAddress = await poolContract.poolManagerLogic();

    if (!managerLogicAddress || managerLogicAddress === ethers.constants.AddressZero) {
      return { performanceFee: 0, exitCooldown: 24 * 60 * 60 };
    }

    const managerContract = new ethers.Contract(managerLogicAddress, MANAGER_ABI, provider);
    const feeData = await managerContract.getFee().catch(() => [0, 0, 0, 0, 10000]);
    const denominator = feeData[4] || 10000;
    const numerator = feeData[0] || 0;

    return {
      performanceFee: denominator > 0 ? (Number(numerator) / Number(denominator)) * 100 : 0,
      exitCooldown: 24 * 60 * 60,
    };
  } catch (e) {
    return { performanceFee: 0, exitCooldown: 24 * 60 * 60 };
  }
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

    // Convert to checksummed address (lowercase first to fix bad checksums)
    let poolAddress: string;
    try {
      poolAddress = ethers.utils.getAddress(address.toLowerCase());
    } catch {
      return NextResponse.json({ status: "fail", msg: "Invalid address format" }, { status: 400 });
    }

    // Try to get composition (either from SDK or direct contract calls)
    let composition: any[] = [];
    const provider = getServerProvider(chainId);
    try {
      const dhedge = getDhedgeReadOnly(chainId);
      const pool = await dhedge.loadPool(poolAddress);
      composition = await pool.getComposition();
    } catch (sdkErr) {
      console.warn("dHEDGE SDK failed for metrics, using fallback");
      // Composition might be empty - that's ok for new vaults
    }

    // Get TVL via PoolManagerLogic.totalFundValue() (consistent with pools list)
    let tvl = 0;
    try {
      const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
      const managerLogicAddress = await poolContract.poolManagerLogic();
      if (managerLogicAddress && managerLogicAddress !== ethers.constants.AddressZero) {
        const managerContract = new ethers.Contract(managerLogicAddress, MANAGER_ABI, provider);
        const totalFundValue = await managerContract.totalFundValue();
        tvl = Number(ethers.utils.formatEther(totalFundValue));
      }
    } catch {
      // Fall through to composition-based TVL
    }
    if (tvl === 0) {
      tvl = await computeTvl(composition, chainId);
    }
    const sharePrice = await getSharePrice(poolAddress, composition, provider, chainId);
    const { manager, trader } = await getManagerAndTrader(poolAddress, provider);
    const { performanceFee, exitCooldown } = await getPoolFees(poolAddress, provider);

    // Get historical prices: try atlas-api first (fast), fallback to on-chain events
    let historicalPrices: HistoricalPrice[] = [];
    const upstreamPrices = await fetchUpstreamHistoricalPrices(poolAddress);
    if (upstreamPrices && upstreamPrices.length > 0) {
      const invalidTvlCount = upstreamPrices.filter((p) => !(p.fundValue > 0)).length;
      const invalidRatio = invalidTvlCount / upstreamPrices.length;
      const hasNonTrivialOnchainTvl = tvl > 0.5; // ignore dust vaults
      const isUpstreamUnreliable = hasNonTrivialOnchainTvl && invalidRatio >= 0.25;
      historicalPrices = isUpstreamUnreliable
        ? await withTimeout(getHistoricalPrices(poolAddress, undefined, chainId), 15000, [])
        : upstreamPrices;
    } else {
      historicalPrices = await withTimeout(
        getHistoricalPrices(poolAddress, undefined, chainId),
        15000,
        [],
      );
    }

    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

    // Find historical prices at each time window
    const price24h = findPriceAtTimestamp(historicalPrices, oneDayAgo, sharePrice);
    const price1w = findPriceAtTimestamp(historicalPrices, oneWeekAgo, sharePrice);
    const price1m = findPriceAtTimestamp(historicalPrices, oneMonthAgo, sharePrice);

    // Calculate returns
    const returns24h = price24h > 0 ? ((sharePrice - price24h) / price24h) * 100 : 0;
    const returns1w = price1w > 0 ? ((sharePrice - price1w) / price1w) * 100 : 0;
    const returns1m = price1m > 0 ? ((sharePrice - price1m) / price1m) * 100 : 0;

    // Calculate risk metrics
    const riskMetrics = calculateRiskMetrics(historicalPrices);

    // Risk score based on volatility (simplified: higher absolute returns = higher risk)
    const volatility = Math.max(Math.abs(returns24h), Math.abs(returns1w) / 2, Math.abs(returns1m) / 4);
    const riskScore = Math.round(Math.min(100, Math.max(0, volatility * 5)));
    const rawScore = Math.round(
      Math.min(1000, Math.max(0, (tvl / 1000) * 0.3 + (returns1m || 0) * 10 * 0.5 + (100 - riskScore) * 0.2)),
    );
    const aiScore = Math.round(Math.min(100, Math.max(0, rawScore / 10)));

    return NextResponse.json({
      status: "success",
      metrics: {
        tvl,
        sharePrice,
        returns24h,
        returns1w,
        returns1m,
        riskScore,
        aiScore,
        trader,
        manager,
        performanceFee,
        exitCooldown,
        historicalDataPoints: historicalPrices.length,
        sortinoRatio: riskMetrics.sortinoRatio,
        downsideVolatility: riskMetrics.downsideVolatility,
      },
    });
  } catch (err: any) {
    console.error("Metrics error:", err);
    return NextResponse.json({ status: "fail", msg: err?.message || err }, { status: 400 });
  }
}
