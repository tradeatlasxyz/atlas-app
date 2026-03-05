import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getDhedgeReadOnly, getProvider } from "@/lib/dhedge-readonly";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";

// Force dynamic to prevent static generation issues.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

// Configuration
const REVENUE_CACHE_TTL_MS = Number(process.env.REVENUE_CACHE_TTL_MS || "300000"); // 5 min default
const REVENUE_MAX_POOLS = Number(process.env.REVENUE_MAX_POOLS || "15"); // Limit pools to process

// Calculate blocks for 30 days (approximate)
// Base: ~2s per block, Arbitrum: ~0.25s per block, Polygon: ~2s per block
// Using a conservative estimate of 12s average block time for 30 days
const THIRTY_DAYS_IN_SECONDS = 30 * 24 * 60 * 60;
const AVERAGE_BLOCK_TIME_SECONDS = 12; // Conservative estimate
const REVENUE_FEE_LOOKBACK_BLOCKS = Math.floor(THIRTY_DAYS_IN_SECONDS / AVERAGE_BLOCK_TIME_SECONDS); // ~216,000 blocks

const FACTORY_ABI = [
  "function getDeployedFunds() view returns (address[])",
];

const POOL_LOGIC_ABI = [
  "function poolManagerLogic() view returns (address)",
  "event ManagerFeeMinted(address pool, address manager, uint256 available, uint256 daoFee, uint256 managerFee, uint256 tokenPriceAtLastFeeMint)",
  "event EntryFeeMinted(address manager, uint256 entryFeeAmount)",
  "event ExitFeeMinted(address manager, uint256 exitFeeAmount)",
];

const MANAGER_ABI = [
  "function manager() view returns (address)",
];

// In-memory cache for revenue stats
type RevenueData = {
  totalFees: number;
  period: string;
  networks: Array<{
    network: string;
    fees: number;
  }>;
};

type RevenueCache = {
  fetchedAt: number;
  data: RevenueData;
  totalPoolCount: number;
  processedPoolCount: number;
};

const revenueCache = new Map<number, RevenueCache>();

// Cache helpers
const getCachedRevenue = (chainId: number): RevenueCache | null => {
  const cached = revenueCache.get(chainId);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > REVENUE_CACHE_TTL_MS) return null;
  return cached;
};

const setCachedRevenue = (
  chainId: number,
  data: RevenueData,
  totalPoolCount: number,
  processedPoolCount: number
) => {
  revenueCache.set(chainId, {
    fetchedAt: Date.now(),
    data,
    totalPoolCount,
    processedPoolCount,
  });
};

const getFactory = (chainId: number, factoryAddress: string) => {
  const provider = getProvider(chainId);
  return new ethers.Contract(factoryAddress, FACTORY_ABI, provider);
};

// Helper to get manager address for a pool
const getPoolManager = async (
  poolAddress: string,
  provider: ethers.providers.Provider
): Promise<string | null> => {
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const managerLogicAddress = await poolContract.poolManagerLogic();
    
    if (!managerLogicAddress || managerLogicAddress === ethers.constants.AddressZero) {
      return null;
    }

    const managerContract = new ethers.Contract(managerLogicAddress, MANAGER_ABI, provider);
    const manager = await managerContract.manager();
    
    if (manager && manager !== ethers.constants.AddressZero) {
      return manager.toLowerCase();
    }
    return null;
  } catch (e) {
    return null;
  }
};

// Helper to get total fees from a pool for 30 days
const getPoolFees30Days = async (
  poolAddress: string,
  provider: ethers.providers.Provider
): Promise<number> => {
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, currentBlock - REVENUE_FEE_LOOKBACK_BLOCKS);
    
    let totalFees = 0;
    
    // Query ManagerFeeMinted events
    try {
      const managerFeeFilter = poolContract.filters.ManagerFeeMinted();
      const managerFeeEvents = await poolContract.queryFilter(managerFeeFilter, fromBlock, currentBlock);
      
      for (const event of managerFeeEvents) {
        const args = event.args;
        if (args) {
          // daoFee + managerFee are in pool token units (18 decimals)
          const daoFee = args.daoFee ? Number(ethers.utils.formatEther(args.daoFee)) : 0;
          const managerFee = args.managerFee ? Number(ethers.utils.formatEther(args.managerFee)) : 0;
          const tokenPrice = args.tokenPriceAtLastFeeMint 
            ? Number(ethers.utils.formatEther(args.tokenPriceAtLastFeeMint)) 
            : 1;
          // Convert to USD value
          totalFees += (daoFee + managerFee) * tokenPrice;
        }
      }
    } catch {
      // Ignore errors for individual event queries
    }
    
    // Query EntryFeeMinted events
    try {
      const entryFeeFilter = poolContract.filters.EntryFeeMinted();
      const entryFeeEvents = await poolContract.queryFilter(entryFeeFilter, fromBlock, currentBlock);
      
      for (const event of entryFeeEvents) {
        const args = event.args;
        if (args?.entryFeeAmount) {
          // Entry fees are in pool token units
          totalFees += Number(ethers.utils.formatEther(args.entryFeeAmount));
        }
      }
    } catch {
      // Ignore errors
    }
    
    // Query ExitFeeMinted events
    try {
      const exitFeeFilter = poolContract.filters.ExitFeeMinted();
      const exitFeeEvents = await poolContract.queryFilter(exitFeeFilter, fromBlock, currentBlock);
      
      for (const event of exitFeeEvents) {
        const args = event.args;
        if (args?.exitFeeAmount) {
          // Exit fees are in pool token units
          totalFees += Number(ethers.utils.formatEther(args.exitFeeAmount));
        }
      }
    } catch {
      // Ignore errors
    }
    
    return totalFees;
  } catch (e) {
    return 0;
  }
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const networkParam = searchParams.get("network");
    const periodParam = searchParams.get("period") || "30";
    
    const chainId = resolveChainId(networkParam);
    const networkConfig = resolveNetworkConfig(networkParam);
    
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        { 
          status: "fail", 
          msg: "Supported networks: Base (8453) and Arbitrum (42161)" 
        },
        { status: 400 }
      );
    }

    // Check for cached revenue data
    const cached = getCachedRevenue(chainId);
    if (cached) {
      return NextResponse.json({
        status: "ok",
        data: cached.data,
        cached: true,
        cacheAge: Date.now() - cached.fetchedAt,
      });
    }

    // Fetch pools
    const factory = getFactory(chainId, networkConfig.factoryAddress);
    let pools: string[] = [];
    try {
      pools = await factory.getDeployedFunds();
    } catch (e: any) {
      console.error("Failed to fetch deployed funds:", e?.message);
      return NextResponse.json({
        status: "fail",
        msg: "Failed to fetch pool data from blockchain",
        data: {
          totalFees: 0,
          period: `${periodParam} Days`,
          networks: [],
        },
      });
    }
    
    if (!pools || pools.length === 0) {
      const emptyData: RevenueData = {
        totalFees: 0,
        period: `${periodParam} Days`,
        networks: [],
      };
      setCachedRevenue(chainId, emptyData, 0, 0);
      return NextResponse.json({
        status: "ok",
        data: emptyData,
      });
    }

    // Initialize dHEDGE SDK
    let dhedge;
    try {
      dhedge = getDhedgeReadOnly(chainId);
    } catch (e: any) {
      console.error("Failed to initialize dHEDGE SDK:", e?.message);
      const errorData: RevenueData = {
        totalFees: 0,
        period: `${periodParam} Days`,
        networks: [{
          network: networkConfig.name,
          fees: 0,
        }],
      };
      return NextResponse.json({
        status: "partial",
        data: errorData,
        error: "Failed to initialize SDK",
      });
    }

    const provider = getProvider(chainId);
    const totalPoolCount = pools.length;
    // Limit pools to process to avoid timeout
    const poolsToProcess = pools.slice(0, REVENUE_MAX_POOLS);
    
    let totalFees = 0;

    // Process pools in batches
    const batchSize = 5;
    for (let i = 0; i < poolsToProcess.length; i += batchSize) {
      const batch = poolsToProcess.slice(i, i + batchSize);
      await Promise.all(batch.map(async (poolAddr) => {
        try {
          // Get fees for this pool (30-day lookback)
          const poolFees = await getPoolFees30Days(poolAddr, provider);
          totalFees += poolFees;
        } catch (e) {
          // Skip failed pools silently
        }
      }));
    }

    const revenueData: RevenueData = {
      totalFees: Math.round(totalFees * 100) / 100,
      period: `${periodParam} Days`,
      networks: [
        {
          network: networkConfig.name,
          fees: Math.round(totalFees * 100) / 100,
        },
      ],
    };
    
    // Cache the results
    setCachedRevenue(chainId, revenueData, totalPoolCount, poolsToProcess.length);

    return NextResponse.json({
      status: "ok",
      data: revenueData,
      cached: false,
    });
  } catch (err: any) {
    console.error("Revenue route error:", err?.message);
    return NextResponse.json(
      {
        status: "fail",
        msg: err?.message || "Unknown error",
        data: {
          totalFees: 0,
          period: "30 Days",
          networks: [],
        },
      },
      { status: 500 }
    );
  }
}
