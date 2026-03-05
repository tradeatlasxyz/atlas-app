export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getServerProvider } from "@/lib/dhedge-readonly";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";
import { getPoolReturns } from "@/lib/historical-prices";
import { getBlockLookback } from "@/lib/chain-blocks";
import {
  loadPoolsCache,
  savePoolsCache,
  getPoolStatsFromCache,
  setPoolStatsInCache,
  getCacheStats,
  type PoolsCacheData,
} from "@/lib/cache";

// Simple ERC20 ABI for name/symbol
const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function totalSupply() view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
];

// PoolFactory ABI (minimal)
const FACTORY_ABI = [
  "function getDeployedFunds() view returns (address[])",
  "event FundCreated(address fundAddress,bool isPoolPrivate,string fundName,string managerName,address manager,uint256 time,uint256 performanceFeeNumerator,uint256 managerFeeNumerator,uint256 managerFeeDenominator)",
];

// Pool + manager ABI (minimal) for TVL (no subgraph / no CoinGecko)
const POOL_LOGIC_ABI = ["function poolManagerLogic() view returns (address)"];
const MANAGER_LOGIC_ABI = ["function totalFundValue() view returns (uint256)"];

// Helper to get factory for a network
const getFactory = (chainId: number, factoryAddress: string) => {
  const provider = getServerProvider(chainId);
  return new ethers.Contract(factoryAddress, FACTORY_ABI, provider);
};

const getFundCreatedTopic = () => new ethers.utils.Interface(FACTORY_ABI).getEventTopic("FundCreated");

type PoolsCache = {
  fetchedAt: number;
  pools: string[];
};

type PoolStats = {
  address: string;
  name: string;
  symbol: string;
  tvl: number;
  returns24h: number;
  returns1w: number;
  returns1m: number;
  riskScore: number;
  aiScore?: number;
  score?: number;
  network: number;
  version?: number;
};

type PoolStatsCache = {
  fetchedAt: number;
  value: PoolStats;
};

// Cache TTL configuration - can be overridden via environment variables
const POOLS_CACHE_TTL_MS = Number(process.env.POOLS_CACHE_TTL_MS || "300000"); // 5 min default
const POOL_STATS_CACHE_TTL_MS = Number(process.env.POOL_STATS_CACHE_TTL_MS || "300000"); // 5 min default
// Use getDeployedFunds() instead of log scanning - much faster
const DEFAULT_LOOKBACK_BLOCKS = 100000; // Reduced - only used as fallback
const SUBGRAPH_URLS: Record<number, string | undefined> = {
  8453: process.env.SUBGRAPH_URL_BASE || process.env.SUBGRAPH_URL,
  42161: process.env.SUBGRAPH_URL_ARBITRUM,
};
const PROTOCOL_IDS: Record<number, string> = {
  8453: "atlas-base",
  42161: "atlas-arbitrum",
};

const poolsCache = new Map<number, PoolsCache>();
const poolStatsCache = new Map<number, Map<string, PoolStatsCache>>();
const POOL_STATS_CACHE_VERSION = 3;

const getPoolStatsCacheForChain = (chainId: number) => {
  let cache = poolStatsCache.get(chainId);
  if (!cache) {
    cache = new Map<string, PoolStatsCache>();
    poolStatsCache.set(chainId, cache);
  }
  return cache;
};

// Fetch pools using getDeployedFunds() - fast and reliable
const fetchPoolsFromFactory = async (
  chainId: number,
  factoryAddress: string,
  debugMode?: boolean,
): Promise<string[]> => {
  try {
    if (debugMode) {
      console.log(`[Pools API] Chain ${chainId}: Fetching pools from factory ${factoryAddress}`);
    }
    const factory = getFactory(chainId, factoryAddress);
    const pools = await factory.getDeployedFunds();
    const result = pools || [];
    if (debugMode) {
      console.log(`[Pools API] Chain ${chainId}: Factory returned ${result.length} pools`);
    }
    return result;
  } catch (e: any) {
    console.error(`[Pools API] Chain ${chainId}: Failed to fetch pools from factory ${factoryAddress}:`, e?.message);
    return [];
  }
};

const getStartBlock = async (provider: ethers.providers.Provider) => {
  const envStart = Number(process.env.POOL_FACTORY_START_BLOCK);
  if (Number.isFinite(envStart) && envStart > 0) return envStart;
  const envLookback = Number(process.env.POOL_FACTORY_LOOKBACK_BLOCKS);
  const latest = await provider.getBlockNumber();
  if (Number.isFinite(envLookback) && envLookback > 0) {
    return Math.max(0, latest - envLookback);
  }
  return Math.max(0, latest - DEFAULT_LOOKBACK_BLOCKS);
};

const fetchPoolsFromLogs = async (
  chainId: number,
  factoryAddress: string,
  startOverride?: number,
  debugMode?: boolean,
): Promise<string[]> => {
  const provider = getServerProvider(chainId);
  const topic = getFundCreatedTopic();
  const latest = await provider.getBlockNumber();
  const start = typeof startOverride === "number" ? startOverride : await getStartBlock(provider);
  const step = 50_000;
  const pools: string[] = [];
  const iface = new ethers.utils.Interface(FACTORY_ABI);

  if (debugMode) {
    console.log(`[Pools API] Chain ${chainId}: Scanning logs from block ${start} to ${latest}`);
  }

  for (let from = start; from <= latest; from += step) {
    const to = Math.min(from + step - 1, latest);
    try {
      const logs = await provider.getLogs({
        address: factoryAddress,
        fromBlock: from,
        toBlock: to,
        topics: [topic],
      });
      for (const log of logs) {
        try {
          const parsed = iface.parseLog(log);
          const addr = (parsed?.args?.fundAddress as string) || "";
          if (addr) pools.push(addr);
        } catch {
          // Ignore parse errors
        }
      }
    } catch (err: any) {
      if (debugMode) {
        console.log(`[Pools API] Chain ${chainId}: Error scanning blocks ${from}-${to}:`, err?.message);
      }
      // Continue with next range
    }
  }

  if (debugMode) {
    console.log(`[Pools API] Chain ${chainId}: Found ${pools.length} pools from log scanning`);
  }
  return pools;
};

const toNumber = (value?: string | null) => {
  if (!value) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const fetchTvlUsd = async (poolAddress: string, provider: ethers.providers.Provider) => {
  // totalFundValue() returns USD value with 18 decimals in dHEDGE contracts.
  // This is much cheaper than fetching composition + CoinGecko prices.
  try {
    const pool = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const managerLogic = await pool.poolManagerLogic();
    if (!managerLogic || managerLogic === ethers.constants.AddressZero) return 0;
    const manager = new ethers.Contract(managerLogic, MANAGER_LOGIC_ABI, provider);
    const fundValue: ethers.BigNumber = await manager.totalFundValue();
    return Number(ethers.utils.formatUnits(fundValue, 18));
  } catch {
    return 0;
  }
};

const computeScore = (tvl: number, returns1m: number) => {
  const volatility = Math.abs(returns1m) / 4;
  const riskScore = Math.round(Math.min(100, Math.max(0, volatility * 5)));
  const rawScore = Math.round(
    Math.min(1000, Math.max(0, (tvl / 1000) * 0.3 + (returns1m || 0) * 10 * 0.5 + (100 - riskScore) * 0.2)),
  );
  const aiScore = Math.round(Math.min(100, Math.max(0, rawScore / 10)));
  return { riskScore, score: rawScore, aiScore };
};

const getReturnsFromSnapshots = (snapshots: Array<{ date: string; sharePrice: string }>) => {
  if (!snapshots.length) {
    return { returns24h: 0, returns1w: 0, returns1m: 0 };
  }
  const current = toNumber(snapshots[0]?.sharePrice);
  const currentDate = Number(snapshots[0]?.date || 0);
  if (!current || !currentDate) {
    return { returns24h: 0, returns1w: 0, returns1m: 0 };
  }

  const findByOffset = (offset: number) => snapshots.find((snap) => Number(snap.date) <= currentDate - offset);

  const snap24h = findByOffset(1);
  const snap1w = findByOffset(7);
  const snap1m = findByOffset(30);

  const calc = (past?: { sharePrice: string }) => {
    const pastPrice = past ? toNumber(past.sharePrice) : 0;
    return pastPrice > 0 ? ((current - pastPrice) / pastPrice) * 100 : 0;
  };

  return {
    returns24h: calc(snap24h),
    returns1w: calc(snap1w),
    returns1m: calc(snap1m),
  };
};

const fetchPoolsFromSubgraph = async (
  chainId: number,
  limit: number,
  offset: number,
  debugMode?: boolean,
): Promise<{ pools: PoolStats[]; total: number; source: "subgraph" } | null> => {
  const subgraphUrl = SUBGRAPH_URLS[chainId];
  if (!subgraphUrl) {
    if (debugMode) {
      console.log(`[Pools API] Chain ${chainId}: No subgraph URL configured`);
    }
    return null;
  }
  const protocolId = PROTOCOL_IDS[chainId] || PROTOCOL_IDS[8453];
  const query = `
    query Pools($first: Int!, $skip: Int!) {
      pools(first: $first, skip: $skip, orderBy: createdAt, orderDirection: desc) {
        id
        name
        symbol
        dailySnapshots(first: 31, orderBy: date, orderDirection: desc) {
          date
          tvl
          sharePrice
        }
      }
      protocol(id: "${protocolId}") {
        totalPools
      }
    }
  `;

  try {
    const res = await fetch(subgraphUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables: { first: limit, skip: offset } }),
      cache: "no-store",
    });
    if (!res.ok) {
      if (debugMode) {
        console.log(`[Pools API] Chain ${chainId}: Subgraph HTTP error ${res.status}`);
      }
      return null;
    }
    const payload = await res.json();
    if (payload.errors) {
      if (debugMode) {
        console.log(`[Pools API] Chain ${chainId}: Subgraph query errors:`, payload.errors);
      }
      return null;
    }

    const pools = (payload?.data?.pools as any[]) || [];
    const totalPools = payload?.data?.protocol?.totalPools ? Number(payload.data.protocol.totalPools) : pools.length;

    if (debugMode) {
      console.log(`[Pools API] Chain ${chainId}: Fetched ${pools.length} pools from subgraph`);
    }

    const mapped: PoolStats[] = pools.map((pool) => {
      const snapshots = pool.dailySnapshots || [];
      const latest = snapshots[0];
      const tvl = latest?.tvl ? toNumber(latest.tvl) / 1e18 : 0;
      const { returns24h, returns1w, returns1m } = getReturnsFromSnapshots(snapshots);
      const volatility = Math.max(Math.abs(returns24h), Math.abs(returns1w) / 2, Math.abs(returns1m) / 4);
      const riskScore = Math.round(Math.min(100, Math.max(0, volatility * 5)));
      const score = Math.round(
        Math.min(1000, Math.max(0, (tvl / 1000) * 0.3 + (returns1m || 0) * 10 * 0.5 + (100 - riskScore) * 0.2)),
      );
      const aiScore = Math.round(Math.min(100, Math.max(0, score / 10)));

      return {
        address: pool.id,
        name: pool.name || pool.id,
        symbol: pool.symbol || "POOL",
        tvl,
        returns24h,
        returns1w,
        returns1m,
        riskScore,
        aiScore,
        score,
        network: chainId,
      };
    });

    return { pools: mapped, total: totalPools, source: "subgraph" };
  } catch (err: any) {
    if (debugMode) {
      console.log(`[Pools API] Chain ${chainId}: Subgraph fetch error:`, err?.message);
    }
    return null;
  }
};
// Cache functions now use persistent file-based cache in addition to memory
const getCachedPools = (chainId: number): string[] | null => {
  // Try memory cache first
  const cached = poolsCache.get(chainId);
  if (cached && Date.now() - cached.fetchedAt <= POOLS_CACHE_TTL_MS) {
    return cached.pools;
  }

  // Try persistent cache
  const persistentCache = loadPoolsCache(chainId);
  if (persistentCache && Date.now() - persistentCache.fetchedAt <= POOLS_CACHE_TTL_MS) {
    poolsCache.set(chainId, { fetchedAt: persistentCache.fetchedAt, pools: persistentCache.pools });
    return persistentCache.pools;
  }

  return null;
};

const normalizePools = (pools: string[]) => {
  const map = new Map<string, string>();
  for (const addr of pools) {
    if (!addr) continue;
    map.set(addr.toLowerCase(), addr);
  }
  return Array.from(map.values());
};

const setCachedPools = async (pools: string[], chainId: number, blockNumberOverride?: number) => {
  const provider = getServerProvider(chainId);
  const blockNumber =
    typeof blockNumberOverride === "number" ? blockNumberOverride : await provider.getBlockNumber().catch(() => 0);

  const normalizedPools = normalizePools(pools);
  poolsCache.set(chainId, { fetchedAt: Date.now(), pools: normalizedPools });

  // Save to persistent cache
  savePoolsCache(
    {
      pools: normalizedPools,
      fetchedAt: Date.now(),
      blockNumber,
    },
    chainId,
  );
};

const getPoolsCacheSnapshot = (chainId: number) => {
  const persistentCache = loadPoolsCache(chainId);
  if (!persistentCache) return null;
  return {
    ...persistentCache,
    ageMs: Date.now() - persistentCache.fetchedAt,
  };
};

const refreshPoolsCache = async (
  chainId: number,
  factoryAddress: string,
  cached?: PoolsCacheData | null,
  debugMode?: boolean,
) => {
  const provider = getServerProvider(chainId);
  const latest = await provider.getBlockNumber().catch(() => 0);
  const startBlock = await getStartBlock(provider);
  const lastBlock = cached?.blockNumber ?? 0;
  const scanStart = Math.max(startBlock, lastBlock + 1);

  if (debugMode) {
    console.log(`[Pools API] Chain ${chainId}: Refreshing cache from block ${scanStart} to ${latest}`);
  }

  if (scanStart > latest) {
    if (cached?.pools?.length) {
      await setCachedPools(cached.pools, chainId, latest);
      return cached.pools;
    }
    return [];
  }

  // Try factory first for incremental updates (much faster)
  try {
    const factoryPools = await fetchPoolsFromFactory(chainId, factoryAddress, debugMode);
    if (factoryPools.length > 0) {
      // Merge with cached pools, removing duplicates
      const existingSet = new Set((cached?.pools || []).map((p) => p.toLowerCase()));
      const newPools = factoryPools.filter((p) => !existingSet.has(p.toLowerCase()));
      const merged = cached?.pools?.length ? [...cached.pools, ...newPools] : factoryPools;
      await setCachedPools(merged, chainId, latest);
      if (debugMode && newPools.length > 0) {
        console.log(`[Pools API] Chain ${chainId}: Found ${newPools.length} new pools via factory refresh`);
      }
      return merged;
    }
  } catch (e: any) {
    if (debugMode) {
      console.log(`[Pools API] Chain ${chainId}: Factory refresh failed, falling back to logs:`, e?.message);
    }
  }

  // Fallback to log scanning for incremental updates
  const newPools = await fetchPoolsFromLogs(chainId, factoryAddress, scanStart, debugMode);
  const merged = cached?.pools?.length ? [...cached.pools, ...newPools] : newPools;
  await setCachedPools(merged, chainId, latest);
  return merged;
};

const getCachedPoolStats = (address: string, chainId: number): PoolStats | null => {
  const chainCache = getPoolStatsCacheForChain(chainId);
  // Try memory cache first
  const cached = chainCache.get(address);
  if (cached && Date.now() - cached.fetchedAt <= POOL_STATS_CACHE_TTL_MS) {
    if (cached.value?.version !== POOL_STATS_CACHE_VERSION) return null;
    return cached.value;
  }

  // Try persistent cache
  const persistentCache = getPoolStatsFromCache(address, chainId);
  if (persistentCache && Date.now() - persistentCache.fetchedAt <= POOL_STATS_CACHE_TTL_MS) {
    if ((persistentCache as any).version !== POOL_STATS_CACHE_VERSION) return null;
    const value: PoolStats = {
      address: persistentCache.address,
      name: persistentCache.name,
      symbol: persistentCache.symbol,
      tvl: persistentCache.tvl,
      returns24h: persistentCache.returns24h,
      returns1w: persistentCache.returns1w,
      returns1m: persistentCache.returns1m,
      riskScore: persistentCache.riskScore,
      aiScore: persistentCache.aiScore,
      score: persistentCache.score,
      network: persistentCache.network,
      version: (persistentCache as any).version,
    };
    chainCache.set(address, { fetchedAt: persistentCache.fetchedAt, value });
    return value;
  }

  return null;
};

const setCachedPoolStats = (address: string, value: PoolStats, chainId: number) => {
  const chainCache = getPoolStatsCacheForChain(chainId);
  const versioned: PoolStats = { ...value, version: POOL_STATS_CACHE_VERSION };
  chainCache.set(address, { fetchedAt: Date.now(), value: versioned });

  // Save to persistent cache
  setPoolStatsInCache(
    {
      ...versioned,
      fetchedAt: Date.now(),
    },
    POOL_STATS_CACHE_TTL_MS,
    chainId,
  );
};

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const networkParam = searchParams.get("network");
  try {
    const search = searchParams.get("search");
    const debug = searchParams.get("debug") === "1";
    const limitParam = Number(searchParams.get("limit") || "10");
    const offsetParam = Number(searchParams.get("offset") || "0");
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(100, limitParam)) : 10;
    const offset = Number.isFinite(offsetParam) ? Math.max(0, offsetParam) : 0;

    const chainId = resolveChainId(networkParam);
    const networkConfig = resolveNetworkConfig(networkParam);
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        { status: "fail", msg: "Supported networks: Base (8453) and Arbitrum (42161)" },
        { status: 400 },
      );
    }

    let pools: string[] = [];
    let debugInfo: Record<string, any> | undefined;
    const resolvedRpc = networkConfig.rpcUrl || "";

    let provider: ethers.providers.Provider;
    try {
      provider = getServerProvider(chainId);
    } catch (e: any) {
      console.error(`[Pools API] Chain ${chainId}: Failed to create provider:`, e?.message);
      return NextResponse.json(
        {
          status: "fail",
          msg: `Failed to connect to ${chainId === 42161 ? "Arbitrum" : "Base"} network. Please check RPC configuration.`,
          pools: [],
          network: chainId,
        },
        { status: 503 },
      );
    }

    const subgraphResult = await fetchPoolsFromSubgraph(chainId, limit, offset, debug);
    let dataSource: "subgraph" | "factory" | "logs" | "cache" = "cache";

    if (subgraphResult) {
      dataSource = "subgraph";
      let subgraphPools = subgraphResult.pools;
      if (search) {
        const searchLower = search.toLowerCase();
        subgraphPools = subgraphPools.filter(
          (p) =>
            p.name.toLowerCase().includes(searchLower) ||
            p.symbol.toLowerCase().includes(searchLower) ||
            p.address.toLowerCase().includes(searchLower),
        );
      }

      return NextResponse.json({
        status: "success",
        pools: subgraphPools,
        total: subgraphResult.total,
        network: chainId,
        ...(debug
          ? { debug: { dataSource: "subgraph", subgraphUrl: SUBGRAPH_URLS[chainId] ? "configured" : "missing" } }
          : {}),
      });
    }
    if (debug) {
      console.log(
        `[Pools API] Chain ${chainId}: RPC resolved:`,
        resolvedRpc ? `${resolvedRpc.slice(0, 32)}...` : "missing",
      );
      console.log(`[Pools API] Chain ${chainId}: Factory address:`, networkConfig.factoryAddress);
      console.log(`[Pools API] Chain ${chainId}: Subgraph URL configured:`, Boolean(SUBGRAPH_URLS[chainId]));
    }

    // Test RPC connection
    let latest = 0;
    try {
      latest = await provider.getBlockNumber();
      if (debug) {
        console.log(`[Pools API] Chain ${chainId}: Current block: ${latest}`);
      }
    } catch (e: any) {
      console.error(`[Pools API] Chain ${chainId}: RPC connection failed:`, e?.message);
      if (debug) {
        console.log(`[Pools API] Chain ${chainId}: Failed to get block number:`, e?.message);
      }
      // Continue with cached data if available, but log the error
    }
    let factoryError: string | undefined;
    let logError: string | undefined;
    const cacheSnapshot = getPoolsCacheSnapshot(chainId);
    const cachedPools = getCachedPools(chainId);
    const stalePools = !cachedPools?.length && cacheSnapshot?.pools?.length ? cacheSnapshot.pools : null;
    const cacheAgeMs = cacheSnapshot?.ageMs ?? null;
    const hasFreshCache = cacheAgeMs !== null && cacheAgeMs <= POOLS_CACHE_TTL_MS;
    const disableLogScan = process.env.POOLS_DISABLE_LOG_SCAN === "1";
    let didRefresh = false;

    if (cachedPools?.length || stalePools?.length) {
      dataSource = "cache";
      pools = cachedPools?.length ? cachedPools : stalePools || [];
      if (debug) {
        console.log(`[Pools API] Chain ${chainId}: Using cached pools (${pools.length}), cache age: ${cacheAgeMs}ms`);
      }
      if (!hasFreshCache && !disableLogScan) {
        didRefresh = true;
        refreshPoolsCache(chainId, networkConfig.factoryAddress, cacheSnapshot, debug).catch((e) => {
          console.warn(`[Pools API] Chain ${chainId}: Background cache refresh failed:`, e?.message);
        });
      }
    } else {
      // Try factory first (fastest)
      try {
        pools = await fetchPoolsFromFactory(chainId, networkConfig.factoryAddress, debug);
        if (pools.length > 0) {
          dataSource = "factory";
        }
      } catch (e: any) {
        factoryError = e?.message || "factory_fetch_failed";
        if (debug) {
          console.log(`[Pools API] Chain ${chainId}: Factory fetch error:`, factoryError);
        }
      }

      // Fallback to log scanning if factory didn't return pools
      if (!pools.length && !disableLogScan) {
        try {
          pools = await fetchPoolsFromLogs(chainId, networkConfig.factoryAddress, undefined, debug);
          if (pools.length > 0) {
            dataSource = "logs";
          }
          didRefresh = true;
        } catch (e: any) {
          logError = e?.message || "log_fetch_failed";
          if (debug) {
            console.log(`[Pools API] Chain ${chainId}: Log scan error:`, logError);
          }
        }
      }
    }

    if (pools.length) {
      await setCachedPools(pools, chainId);
    } else if (debug) {
      console.log(`[Pools API] Chain ${chainId}: No pools found via ${dataSource}`);
      if (chainId === 42161) {
        console.log(`[Pools API] Arbitrum: Check factory address ${networkConfig.factoryAddress}`);
        console.log(`[Pools API] Arbitrum: RPC available:`, Boolean(resolvedRpc));
      }
    }

    // Get cache stats for debugging
    const cacheStats = getCacheStats(chainId);

    if (debug) {
      const redactedRpc = resolvedRpc ? resolvedRpc.replace(/\/v2\/.*/, "/v2/<redacted>") : "";
      debugInfo = {
        dataSource,
        rpc: redactedRpc,
        factoryAddress: networkConfig.factoryAddress,
        env: {
          NEXT_PUBLIC_BASE_RPC_URL: Boolean(process.env.NEXT_PUBLIC_BASE_RPC_URL),
          NEXT_PUBLIC_ARBITRUM_RPC_URL: Boolean(process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL),
          SUBGRAPH_URL_BASE: Boolean(process.env.SUBGRAPH_URL_BASE),
          SUBGRAPH_URL_ARBITRUM: Boolean(process.env.SUBGRAPH_URL_ARBITRUM),
          SUBGRAPH_URL: Boolean(process.env.SUBGRAPH_URL),
        },
        latestBlock: latest,
        totalPools: pools.length,
        poolsFetched: 0,
        limit,
        offset,
        cacheStats,
        poolsCacheAgeMs: cacheAgeMs,
        poolStatsCacheSize: getPoolStatsCacheForChain(chainId).size,
        lastScannedBlock: cacheSnapshot?.blockNumber ?? null,
        refreshed: didRefresh,
        logError,
        factoryError,
        subgraphUrlConfigured: Boolean(SUBGRAPH_URLS[chainId]),
      };
    }

    const maxPools = Number(process.env.POOLS_API_MAX_POOLS || "0");
    const limitedPools = maxPools > 0 ? pools.slice(0, maxPools) : pools;
    const totalPools = limitedPools.length;
    const poolsToFetch = limitedPools.slice(offset, offset + limit);
    if (debug && debugInfo) {
      debugInfo.poolsFetched = poolsToFetch.length;
    }

    // FAST MODE: Just fetch name/symbol for list view
    const results = await Promise.all(
      poolsToFetch.map(async (addr) => {
        try {
          // Check cache first
          const cached = getCachedPoolStats(addr, chainId);
          if (cached) return cached;

          const contract = new ethers.Contract(addr, ERC20_ABI, provider);

          // Fetch name and symbol with timeout
          let name = addr;
          let symbol = "POOL";
          let totalSupply: ethers.BigNumber | null = null;
          try {
            const timeoutPromise = new Promise<[string, string]>((_, reject) =>
              setTimeout(() => reject(new Error("timeout")), 5000),
            );
            [name, symbol] = await Promise.race([Promise.all([contract.name(), contract.symbol()]), timeoutPromise]);
            totalSupply = await Promise.race<ethers.BigNumber>([
              contract.totalSupply(),
              new Promise<ethers.BigNumber>((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
            ]);
          } catch (nameErr) {
            console.warn(`Failed to fetch name/symbol for ${addr}`);
            // Use truncated address as fallback name
            name = `Vault ${addr.slice(0, 6)}...${addr.slice(-4)}`;
          }

          // Fetch TVL cheaply from on-chain totalFundValue() with timeout
          const tvl = await Promise.race<number>([
            fetchTvlUsd(addr, provider),
            new Promise<number>((resolve) => setTimeout(() => resolve(0), 4000)),
          ]);

          const supply = totalSupply && totalSupply.gt(0) ? Number(ethers.utils.formatUnits(totalSupply, 18)) : 0;
          const sharePrice = supply > 0 ? tvl / supply : 1;

          // Fetch returns (for sorting filters) with chain-aware lookback + timeout
          const returns = await Promise.race([
            getPoolReturns(addr, sharePrice, { chainId, blockLookback: getBlockLookback(chainId, 45) }),
            new Promise<{ returns24h: number; returns1w: number; returns1m: number; historicalDataPoints: number }>(
              (resolve) =>
                setTimeout(() => resolve({ returns24h: 0, returns1w: 0, returns1m: 0, historicalDataPoints: 0 }), 6000),
            ),
          ]);

          const scoreParts = computeScore(tvl, returns.returns1m);

          const value = {
            address: addr,
            name,
            symbol,
            tvl,
            returns24h: returns.returns24h,
            returns1w: returns.returns1w,
            returns1m: returns.returns1m,
            riskScore: scoreParts.riskScore,
            aiScore: scoreParts.aiScore,
            score: scoreParts.score,
            network: chainId,
          };
          setCachedPoolStats(addr, value, chainId);
          return value;
        } catch (err) {
          console.error(`Failed to process pool ${addr}:`, err);
          const value = {
            address: addr,
            name: `Vault ${addr.slice(0, 6)}...${addr.slice(-4)}`,
            symbol: "VAULT",
            tvl: 0,
            returns24h: 0,
            returns1w: 0,
            returns1m: 0,
            riskScore: 50,
            aiScore: 0,
            score: 0,
            network: chainId,
          };
          setCachedPoolStats(addr, value, chainId);
          return value;
        }
      }),
    );

    // Filter by search if provided
    let filtered = results;
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = results.filter(
        (p) =>
          p.name.toLowerCase().includes(searchLower) ||
          p.symbol.toLowerCase().includes(searchLower) ||
          p.address.toLowerCase().includes(searchLower),
      );
    }

    return NextResponse.json({
      status: "success",
      pools: filtered,
      total: totalPools,
      network: chainId,
      ...(debugInfo ? { debug: debugInfo } : {}),
    });
  } catch (err: any) {
    // Log error for debugging but return a safe response
    const chainId = networkParam ? resolveChainId(networkParam) : null;
    console.error(`[Pools API] Error fetching pools${chainId ? ` for chain ${chainId}` : ""}:`, err);
    return NextResponse.json(
      {
        status: "fail",
        msg: err?.message || "Failed to fetch pools",
        pools: [], // Return empty array on error
        network: chainId || undefined,
      },
      { status: 500 },
    );
  }
}
