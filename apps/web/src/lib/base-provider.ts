import { ethers } from "ethers";
import { baseConfig } from "@/config/base";

const BASE_NETWORK = { chainId: 8453, name: "base" } as const;

export function getBaseRpcUrls(): string[] {
  // Priority order: env variable first, then config, then public fallbacks
  const urls: string[] = [];
  
  // Primary: Environment variable (usually Alchemy/Infura)
  const envUrl = process.env.NEXT_PUBLIC_BASE_RPC_URL?.trim();
  if (envUrl) urls.push(envUrl);
  
  // Secondary: Config RPC
  const configUrl = baseConfig.rpcUrl?.trim();
  if (configUrl && configUrl !== envUrl) urls.push(configUrl);
  
  // Fallbacks (public RPCs - use sparingly due to rate limits)
  const fallbacks = [
    "https://base.llamarpc.com",
    "https://1rpc.io/base",
    "https://base-rpc.publicnode.com",
    "https://mainnet.base.org",
  ];
  
  for (const fb of fallbacks) {
    if (!urls.includes(fb)) urls.push(fb);
  }
  
  return urls;
}

let cachedProvider: ethers.providers.StaticJsonRpcProvider | null = null;

export function getBaseReadProvider(): ethers.providers.Provider {
  if (cachedProvider) return cachedProvider;

  const rpcUrls = getBaseRpcUrls();
  const primaryUrl = rpcUrls[0];
  
  // Use a single StaticJsonRpcProvider to avoid FallbackProvider's "cache key" warnings
  // StaticJsonRpcProvider is more efficient for server-side usage (doesn't re-detect network)
  const connection: ethers.utils.ConnectionInfo = {
    url: primaryUrl,
    skipFetchSetup: true,
    timeout: 30_000,
  };
  
  cachedProvider = new ethers.providers.StaticJsonRpcProvider(connection, BASE_NETWORK);
  return cachedProvider;
}

// Reset provider (useful for testing or when RPC changes)
export function resetProvider(): void {
  cachedProvider = null;
}

