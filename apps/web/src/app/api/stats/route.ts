import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getDhedgeReadOnly, getProvider } from "@/lib/dhedge-readonly";
import { fetchPriceUSD } from "@/lib/prices";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";

// Force dynamic to prevent static generation issues.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Set max duration to prevent Vercel timeout (60s for Pro, 10s for Hobby)
export const maxDuration = 60;

// Configuration with env var overrides
const STATS_CACHE_TTL_MS = Number(process.env.STATS_CACHE_TTL_MS || "300000"); // 5 min default
const STATS_MAX_POOLS = Number(process.env.STATS_MAX_POOLS || "15"); // Limit pools to process
const STATS_FEE_LOOKBACK_BLOCKS = Number(process.env.STATS_FEE_LOOKBACK_BLOCKS || "200000"); // ~7 days
const STATS_REQUEST_TIMEOUT_MS = Number(process.env.STATS_REQUEST_TIMEOUT_MS || "8000"); // Request timeout

const FACTORY_ABI = ["function getDeployedFunds() view returns (address[])"];

const POOL_LOGIC_ABI = [
  "function poolManagerLogic() view returns (address)",
  "event ManagerFeeMinted(address pool, address manager, uint256 available, uint256 daoFee, uint256 managerFee, uint256 tokenPriceAtLastFeeMint)",
  "event EntryFeeMinted(address manager, uint256 entryFeeAmount)",
  "event ExitFeeMinted(address manager, uint256 exitFeeAmount)",
];

const MANAGER_ABI = ["function manager() view returns (address)"];

// Default empty stats response
const emptyStats = {
  totalTvl: 0,
  vaultCount: 0,
  managerCount: 0,
  totalFees: 0,
  networks: [] as Array<{
    network: string;
    tvl: number;
    vaults: number;
    managers: number;
    fees: number;
  }>,
};

// In-memory cache for stats
type StatsData = typeof emptyStats;
type StatsCache = {
  fetchedAt: number;
  stats: StatsData;
  totalPoolCount: number;
  processedPoolCount: number;
};

type StatsCoverage = {
  totalPools: number;
  processedPools: number;
  isPartialSample: boolean;
  coverageRatio: number;
};

const buildCoverage = (totalPools: number, processedPools: number): StatsCoverage => {
  const safeTotal = Math.max(0, Number.isFinite(totalPools) ? totalPools : 0);
  const safeProcessed = Math.max(0, Number.isFinite(processedPools) ? processedPools : 0);
  const clampedProcessed = Math.min(safeProcessed, safeTotal || safeProcessed);
  const coverageRatio = safeTotal > 0 ? clampedProcessed / safeTotal : 1;

  return {
    totalPools: safeTotal,
    processedPools: clampedProcessed,
    isPartialSample: safeTotal > 0 && clampedProcessed < safeTotal,
    coverageRatio,
  };
};

const statsCache = new Map<number, StatsCache>();
const computingChains = new Set<number>();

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

// Cache helpers
const getCachedStats = (chainId: number): StatsCache | null => {
  const cached = statsCache.get(chainId);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > STATS_CACHE_TTL_MS) return null;
  return cached;
};

const getStaleCachedStats = (chainId: number): StatsCache | null => {
  // Return stale cache (up to 1 hour old) for immediate response
  const cached = statsCache.get(chainId);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > 3600000) return null; // 1 hour max stale
  return cached;
};

const setCachedStats = (chainId: number, stats: StatsData, totalPoolCount: number, processedPoolCount: number) => {
  statsCache.set(chainId, {
    fetchedAt: Date.now(),
    stats,
    totalPoolCount,
    processedPoolCount,
  });
};

const getFactory = (chainId: number, factoryAddress: string) => {
  const provider = getProvider(chainId);
  return new ethers.Contract(factoryAddress, FACTORY_ABI, provider);
};

// Helper to get manager address for a pool
const getPoolManager = async (poolAddress: string, provider: ethers.providers.Provider): Promise<string | null> => {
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

// Helper to get total fees from a pool (optimized with reduced lookback)
const getPoolFees = async (poolAddress: string, provider: ethers.providers.Provider): Promise<number> => {
  try {
    const poolContract = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    // Reduced lookback: ~7 days instead of ~90 days for faster queries
    const fromBlock = Math.max(0, currentBlock - STATS_FEE_LOOKBACK_BLOCKS);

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

// Background computation function (doesn't block response)
const computeStatsInBackground = async (chainId: number, networkName: string, factoryAddress: string) => {
  if (computingChains.has(chainId)) return; // Prevent concurrent computations
  computingChains.add(chainId);

  try {
    const provider = getProvider(chainId);
    const factory = getFactory(chainId, factoryAddress);
    let pools: string[] = [];

    try {
      pools = await factory.getDeployedFunds();
    } catch (e: any) {
      console.error("Background stats: Failed to fetch deployed funds:", e?.message);
      return;
    }

    if (!pools || pools.length === 0) {
      setCachedStats(chainId, emptyStats, 0, 0);
      return;
    }

    let dhedge;
    try {
      dhedge = getDhedgeReadOnly(chainId);
    } catch (e: any) {
      console.error("Background stats: Failed to initialize dHEDGE SDK:", e?.message);
      return;
    }

    const totalPoolCount = pools.length;
    // Limit pools to process to avoid timeout
    const poolsToProcess = pools.slice(0, STATS_MAX_POOLS);

    let totalTvl = 0;
    let totalFees = 0;
    const managerSet = new Set<string>();

    // Process pools in batches
    const batchSize = 5; // Smaller batch size for reliability
    for (let i = 0; i < poolsToProcess.length; i += batchSize) {
      const batch = poolsToProcess.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (poolAddr) => {
          try {
            // Get manager address and add to set
            const manager = await getPoolManager(poolAddr, provider);
            if (manager) {
              managerSet.add(manager);
            }

            // Calculate TVL
            const pool = await dhedge.loadPool(poolAddr);
            const composition = await pool.getComposition();
            let tvl = 0;
            for (const item of composition) {
              try {
                const balanceValue = (item.balance as any)?._hex || (item.balance as any)?.hex || item.balance;
                const balance = BigInt(balanceValue);
                const decimals = (item as any).decimals || 18;
                const balanceFormatted = Number(ethers.utils.formatUnits(balance, decimals));
                const price = await fetchPriceUSD(item.asset, chainId);
                tvl += balanceFormatted * (price || 0);
              } catch (e) {
                continue;
              }
            }
            totalTvl += tvl;

            // Get fees for this pool
            const poolFees = await getPoolFees(poolAddr, provider);
            totalFees += poolFees;
          } catch (e) {
            // Skip failed pools silently
          }
        }),
      );
    }

    const stats: StatsData = {
      totalTvl,
      vaultCount: totalPoolCount, // Report total pool count even if we only processed some
      managerCount: managerSet.size,
      totalFees: Math.round(totalFees * 100) / 100,
      networks: [
        {
          network: networkName,
          tvl: totalTvl,
          vaults: totalPoolCount,
          managers: managerSet.size,
          fees: Math.round(totalFees * 100) / 100,
        },
      ],
    };

    setCachedStats(chainId, stats, totalPoolCount, poolsToProcess.length);
  } catch (err: any) {
    console.error("Background stats computation error:", err?.message);
  } finally {
    computingChains.delete(chainId);
  }
};

export async function GET(request: NextRequest) {
  try {
    const networkParam = request.nextUrl.searchParams.get("network");
    const chainId = resolveChainId(networkParam);
    const networkConfig = resolveNetworkConfig(networkParam);
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        { status: "fail", msg: "Supported networks: Base (8453) and Arbitrum (42161)" },
        { status: 400 },
      );
    }

    // Check for fresh cached stats first
    const cached = getCachedStats(chainId);
    if (cached) {
      const coverage = buildCoverage(cached.totalPoolCount, cached.processedPoolCount);
      return NextResponse.json({
        status: "success",
        stats: cached.stats,
        cached: true,
        cacheAge: Date.now() - cached.fetchedAt,
        ...coverage,
      });
    }

    // Check for stale cache - return immediately and trigger background refresh
    const staleCache = getStaleCachedStats(chainId);
    if (staleCache) {
      // Trigger background refresh (non-blocking)
      computeStatsInBackground(chainId, networkConfig.name, networkConfig.factoryAddress).catch(console.error);
      const coverage = buildCoverage(staleCache.totalPoolCount, staleCache.processedPoolCount);

      return NextResponse.json({
        status: "cached",
        stats: staleCache.stats,
        cached: true,
        stale: true,
        cacheAge: Date.now() - staleCache.fetchedAt,
        ...coverage,
        message: "Returning stale cache while refreshing in background",
      });
    }

    if (computingChains.has(chainId)) {
      return NextResponse.json({
        status: "partial",
        stats: emptyStats,
        cached: false,
        ...buildCoverage(0, 0),
        message: "Stats computation in progress",
      });
    }

    computingChains.add(chainId);
    const computePromise: Promise<any> = (async () => {
      // No cache at all - compute fresh stats (blocking)
      const factory = getFactory(chainId, networkConfig.factoryAddress);
      let pools: string[] = [];
      try {
        pools = await factory.getDeployedFunds();
      } catch (e: any) {
        console.error("Failed to fetch deployed funds:", e?.message);
        return {
          status: "partial",
          stats: emptyStats,
          ...buildCoverage(0, 0),
          error: "Failed to fetch pool data from blockchain",
        };
      }

      if (!pools || pools.length === 0) {
        return {
          status: "success",
          stats: emptyStats,
          ...buildCoverage(0, 0),
        };
      }

      let dhedge;
      try {
        dhedge = getDhedgeReadOnly(chainId);
      } catch (e: any) {
        console.error("Failed to initialize dHEDGE SDK:", e?.message);
        return {
          status: "partial",
          stats: {
            ...emptyStats,
            vaultCount: pools.length,
            networks: [
              {
                network: networkConfig.name,
                tvl: 0,
                vaults: pools.length,
                managers: 0,
                fees: 0,
              },
            ],
          },
          ...buildCoverage(pools.length, 0),
          error: "Failed to initialize SDK",
        };
      }

      const provider = getProvider(chainId);
      const totalPoolCount = pools.length;
      // Limit pools to process to avoid timeout
      const poolsToProcess = pools.slice(0, STATS_MAX_POOLS);

      let totalTvl = 0;
      let totalFees = 0;
      const managerSet = new Set<string>();

      // Process pools in smaller batches for reliability
      const batchSize = 5;
      for (let i = 0; i < poolsToProcess.length; i += batchSize) {
        const batch = poolsToProcess.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (poolAddr) => {
            try {
              // Get manager address and add to set
              const manager = await getPoolManager(poolAddr, provider);
              if (manager) {
                managerSet.add(manager);
              }

              // Calculate TVL
              const pool = await dhedge.loadPool(poolAddr);
              const composition = await pool.getComposition();
              let tvl = 0;
              for (const item of composition) {
                try {
                  const balanceValue = (item.balance as any)?._hex || (item.balance as any)?.hex || item.balance;
                  const balance = BigInt(balanceValue);
                  const decimals = (item as any).decimals || 18;
                  const balanceFormatted = Number(ethers.utils.formatUnits(balance, decimals));
                  const price = await fetchPriceUSD(item.asset, chainId);
                  tvl += balanceFormatted * (price || 0);
                } catch (e) {
                  continue;
                }
              }
              totalTvl += tvl;

              // Get fees for this pool
              const poolFees = await getPoolFees(poolAddr, provider);
              totalFees += poolFees;
            } catch (e) {
              // Skip failed pools silently
            }
          }),
        );
      }

      const stats: StatsData = {
        totalTvl,
        vaultCount: totalPoolCount, // Report total pool count
        managerCount: managerSet.size,
        totalFees: Math.round(totalFees * 100) / 100,
        networks: [
          {
            network: networkConfig.name,
            tvl: totalTvl,
            vaults: totalPoolCount,
            managers: managerSet.size,
            fees: Math.round(totalFees * 100) / 100,
          },
        ],
      };

      // Cache the results
      setCachedStats(chainId, stats, totalPoolCount, poolsToProcess.length);

      return {
        status: "success",
        stats,
        cached: false,
        ...buildCoverage(totalPoolCount, poolsToProcess.length),
      };
    })()
      .catch((err: any) => {
        console.error("Stats computation error:", err?.message || err);
        return {
          status: "partial",
          stats: emptyStats,
          ...buildCoverage(0, 0),
          error: err?.message || "Unknown error",
        };
      })
      .finally(() => {
        computingChains.delete(chainId);
      });

    const payload = await withTimeout(computePromise, STATS_REQUEST_TIMEOUT_MS, null);
    if (!payload) {
      return NextResponse.json({
        status: "partial",
        stats: emptyStats,
        cached: false,
        timeout: true,
        ...buildCoverage(0, 0),
        message: "Stats computation timed out. Retry shortly.",
      });
    }

    return NextResponse.json(payload);
  } catch (err: any) {
    console.error("Stats route error:", err?.message);
    // Return valid JSON with empty stats instead of 400 error
    return NextResponse.json({
      status: "partial",
      stats: emptyStats,
      ...buildCoverage(0, 0),
      error: err?.message || "Unknown error",
    });
  }
}
