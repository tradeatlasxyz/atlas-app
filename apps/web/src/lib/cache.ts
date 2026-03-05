/**
 * Atlas Cache Utility
 * 
 * Provides persistent caching for pool data to improve API response times.
 * Uses in-memory cache with optional file-based persistence for serverless environments.
 */

import fs from "fs";
import path from "path";

// Cache configuration
const CACHE_DIR = process.env.CACHE_DIR || "/tmp/ts-cache";
const POOLS_CACHE_FILE = path.join(CACHE_DIR, "pools.json");
const STATS_CACHE_FILE = path.join(CACHE_DIR, "stats.json");

const poolsCacheKey = (chainId?: number) => (chainId ? `pools:${chainId}` : "pools");
const statsCacheKey = (chainId?: number) => (chainId ? `stats:${chainId}` : "stats");
const poolStatsCacheKey = (address: string, chainId?: number) =>
  chainId ? `pool:${chainId}:${address.toLowerCase()}` : `pool:${address.toLowerCase()}`;

const poolsCacheFile = (chainId?: number) =>
  chainId ? path.join(CACHE_DIR, `pools-${chainId}.json`) : POOLS_CACHE_FILE;
const statsCacheFile = (chainId?: number) =>
  chainId ? path.join(CACHE_DIR, `stats-${chainId}.json`) : STATS_CACHE_FILE;

// Ensure cache directory exists
const ensureCacheDir = () => {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
  } catch (e) {
    console.warn("Failed to create cache directory:", e);
  }
};

// Generic cache interface
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

// In-memory cache store
const memoryCache = new Map<string, CacheEntry<unknown>>();

/**
 * Get item from cache
 */
export function getFromCache<T>(key: string): T | null {
  const entry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  
  const now = Date.now();
  if (now - entry.timestamp > entry.ttl) {
    memoryCache.delete(key);
    return null;
  }
  
  return entry.data;
}

/**
 * Set item in cache
 */
export function setInCache<T>(key: string, data: T, ttlMs: number): void {
  memoryCache.set(key, {
    data,
    timestamp: Date.now(),
    ttl: ttlMs,
  });
}

/**
 * Get stale item from cache (ignores TTL, up to maxAge)
 */
export function getStaleFromCache<T>(key: string, maxAgeMs: number): T | null {
  const entry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  
  const now = Date.now();
  if (now - entry.timestamp > maxAgeMs) {
    return null;
  }
  
  return entry.data;
}

/**
 * Pools cache specifically
 */
export interface PoolsCacheData {
  pools: string[];
  fetchedAt: number;
  blockNumber: number;
}

export function loadPoolsCache(chainId?: number): PoolsCacheData | null {
  // Try memory cache first
  const memCached = getFromCache<PoolsCacheData>(poolsCacheKey(chainId));
  if (memCached) return memCached;
  
  // Try file cache
  try {
    ensureCacheDir();
    const filePath = poolsCacheFile(chainId);
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      // Validate and return
      if (data && Array.isArray(data.pools) && typeof data.fetchedAt === "number") {
        // Store in memory cache for faster subsequent access
        setInCache(poolsCacheKey(chainId), data, 5 * 60 * 1000); // 5 min TTL
        return data;
      }
    }
  } catch (e) {
    console.warn("Failed to load pools cache from file:", e);
  }
  
  return null;
}

export function savePoolsCache(data: PoolsCacheData, chainId?: number): void {
  // Save to memory cache
  setInCache(poolsCacheKey(chainId), data, 5 * 60 * 1000); // 5 min TTL
  
  // Save to file cache
  try {
    ensureCacheDir();
    fs.writeFileSync(poolsCacheFile(chainId), JSON.stringify(data, null, 2));
  } catch (e) {
    console.warn("Failed to save pools cache to file:", e);
  }
}

/**
 * Stats cache specifically
 */
export interface StatsCacheData {
  totalTvl: number;
  vaultCount: number;
  managerCount: number;
  totalFees: number;
  fetchedAt: number;
}

export function loadStatsCache(chainId?: number): StatsCacheData | null {
  // Try memory cache first
  const memCached = getFromCache<StatsCacheData>(statsCacheKey(chainId));
  if (memCached) return memCached;
  
  // Try file cache
  try {
    ensureCacheDir();
    const filePath = statsCacheFile(chainId);
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      if (data && typeof data.totalTvl === "number") {
        setInCache(statsCacheKey(chainId), data, 5 * 60 * 1000);
        return data;
      }
    }
  } catch (e) {
    console.warn("Failed to load stats cache from file:", e);
  }
  
  return null;
}

export function saveStatsCache(data: StatsCacheData, chainId?: number): void {
  setInCache(statsCacheKey(chainId), data, 5 * 60 * 1000);
  
  try {
    ensureCacheDir();
    fs.writeFileSync(statsCacheFile(chainId), JSON.stringify(data, null, 2));
  } catch (e) {
    console.warn("Failed to save stats cache to file:", e);
  }
}

/**
 * Pool stats cache (per-pool)
 */
export interface PoolStatsCacheData {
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
  fetchedAt: number;
}

export function getPoolStatsFromCache(address: string, chainId?: number): PoolStatsCacheData | null {
  return getFromCache<PoolStatsCacheData>(poolStatsCacheKey(address, chainId));
}

export function setPoolStatsInCache(
  data: PoolStatsCacheData,
  ttlMs: number = 300000,
  chainId?: number
): void {
  setInCache(poolStatsCacheKey(data.address, chainId), data, ttlMs);
}

/**
 * Clear all caches
 */
export function clearAllCaches(): void {
  memoryCache.clear();
  
  try {
    if (fs.existsSync(POOLS_CACHE_FILE)) fs.unlinkSync(POOLS_CACHE_FILE);
    if (fs.existsSync(STATS_CACHE_FILE)) fs.unlinkSync(STATS_CACHE_FILE);
  } catch (e) {
    console.warn("Failed to clear file caches:", e);
  }
}

/**
 * Get cache stats for debugging
 */
export function getCacheStats(chainId?: number): {
  memoryCacheSize: number;
  poolsCacheAge: number | null;
  statsCacheAge: number | null;
} {
  const poolsEntry = memoryCache.get(poolsCacheKey(chainId)) as CacheEntry<PoolsCacheData> | undefined;
  const statsEntry = memoryCache.get(statsCacheKey(chainId)) as CacheEntry<StatsCacheData> | undefined;
  
  return {
    memoryCacheSize: memoryCache.size,
    poolsCacheAge: poolsEntry ? Date.now() - poolsEntry.timestamp : null,
    statsCacheAge: statsEntry ? Date.now() - statsEntry.timestamp : null,
  };
}
