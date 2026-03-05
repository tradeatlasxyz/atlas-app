import axios from "axios";
import { API_BASE } from "@/lib/config";
import { baseConfig } from "@/config/base";
import { resolveNetworkConfig } from "@/lib/network-utils";

export type PoolMeta = {
  address: string;
  name: string;
  symbol: string;
  network?: number;
  tvl?: number;
  returns24h?: number;
  returns1w?: number;
  returns1m?: number;
  riskScore?: number;
  score?: number;
  aiScore?: number;
};

/** Hide test / internal vaults from the UI */
const HIDDEN_VAULT_PATTERNS = [/^test/i, /^atlas/i, /^atlas test/i, /^atlas$/i];
export const filterHiddenVaults = (pools: PoolMeta[]) =>
  pools.filter((p) => !HIDDEN_VAULT_PATTERNS.some((re) => re.test(p.name)));

export const fetchPools = async (
  network?: string,
  options?: { limit?: number; offset?: number }
): Promise<{ pools: PoolMeta[]; total?: number }> => {
  const resolvedNetwork = resolveNetworkConfig(network);
  try {
    const baseUrl = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;
    const params: Record<string, number | string> = {};
    if (options?.limit !== undefined) params.limit = options.limit;
    if (options?.offset !== undefined) params.offset = options.offset;
    if (network) params.network = network;
    const res = await axios.get(`${baseUrl}/pools`, { 
      params,
      timeout: 30000, // 30 second timeout for first load (on-chain calls can be slow)
    });
    if (res.data?.status === "success" && res.data?.pools?.length) {
      const mapped = res.data.pools.map((p: any) => ({
        ...p,
        network: p.network || resolvedNetwork.chainId,
      }));
      return {
        pools: filterHiddenVaults(mapped),
        total: typeof res.data.total === "number" ? res.data.total : undefined,
      };
    }
  } catch (e) {
    // Log error but don't throw - fallback to config
    console.warn("Failed to fetch pools from API, using fallback:", e);
  }
  // Fallback to config pools
  return {
    pools: (resolvedNetwork.pools || baseConfig.pools).map((p: any) => ({
      address: p.address || p,
      name: p.name || p.address || p,
      symbol: p.symbol || "POOL",
      network: resolvedNetwork.chainId,
    })),
  };
};

export const fetchManagedPools = async (
  managerAddress: string,
  network?: string
): Promise<{ pools: PoolMeta[]; error?: string }> => {
  try {
    const baseUrl = API_BASE.endsWith("/") ? API_BASE.slice(0, -1) : API_BASE;
    const res = await axios.get(`${baseUrl}/user/${managerAddress}/managed-pools`, {
      params: network ? { network } : {},
      timeout: 30000,
    });
    if (res.data?.status === "success" || res.data?.status === "partial") {
      return {
        pools: (res.data.pools || []).map((p: any) => ({
          ...p,
          network: p.network || resolveNetworkConfig(network).chainId,
        })),
        error: res.data.error,
      };
    }
    return { pools: [], error: res.data?.msg || res.data?.error };
  } catch (e: any) {
    console.warn("Failed to fetch managed pools:", e?.message);
    return { pools: [], error: e?.message || "Failed to fetch managed pools" };
  }
};
