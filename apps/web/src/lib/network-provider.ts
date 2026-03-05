import { ethers } from "ethers";
import { NetworkConfig, networks, defaultNetwork, baseConfig, arbitrumConfig } from "@/config/networks";

const FALLBACK_RPCS: Record<number, string[]> = {
  [baseConfig.chainId]: [
    "https://base.llamarpc.com",
    "https://1rpc.io/base",
    "https://base-rpc.publicnode.com",
    "https://mainnet.base.org",
  ],
  [arbitrumConfig.chainId]: [
    // Official Arbitrum RPC (most reliable)
    "https://arb1.arbitrum.io/rpc",
    // Public RPCs (fallbacks)
    "https://arbitrum.publicnode.com",
    "https://arbitrum-one.publicnode.com",
    "https://arbitrum.llamarpc.com",
    "https://1rpc.io/arb",
  ],
};

const getEnvRpcUrls = (chainId: number): string[] => {
  const urls: string[] = [];
  const isServer = typeof window === "undefined";

  // Server-side: prefer premium RPCs (Alchemy/Infura) for faster & larger queries
  if (isServer) {
    if (chainId === baseConfig.chainId && process.env.BASE_URL) {
      urls.push(process.env.BASE_URL);
    } else if (chainId === arbitrumConfig.chainId && process.env.ARBITRUM_URL) {
      urls.push(process.env.ARBITRUM_URL);
    }
  }

  // Public URLs (available on both client and server)
  if (chainId === baseConfig.chainId) {
    const list = process.env.NEXT_PUBLIC_BASE_RPC_URLS;
    if (list) urls.push(...list.split(","));
    if (process.env.NEXT_PUBLIC_BASE_RPC_URL) urls.push(process.env.NEXT_PUBLIC_BASE_RPC_URL);
  } else if (chainId === arbitrumConfig.chainId) {
    const list = process.env.NEXT_PUBLIC_ARBITRUM_RPC_URLS;
    if (list) urls.push(...list.split(","));
    if (process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL) urls.push(process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL);
  }
  return urls.map((value) => value.trim()).filter(Boolean);
};

const uniq = (values: string[]) => {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
};

const providers = new Map<number, ethers.providers.Provider>();

export const getRpcUrls = (chainId: number): string[] => {
  const config = networks[chainId] || defaultNetwork;
  const fromEnv = getEnvRpcUrls(chainId);
  const fromConfig = config.rpcUrl ? [config.rpcUrl] : [];
  const fallbacks = FALLBACK_RPCS[chainId] || [];
  return uniq([...fromEnv, ...fromConfig, ...fallbacks]);
};

// Create fallback provider using ethers built-in FallbackProvider
const createFallbackProvider = (rpcUrls: string[], chainId: number, name: string): ethers.providers.Provider => {
  const providers = rpcUrls.map((url, index) => {
    const connection: ethers.utils.ConnectionInfo = {
      url,
      skipFetchSetup: true,
      timeout: 15_000, // Shorter timeout for faster fallback
    };
    const provider = new ethers.providers.StaticJsonRpcProvider(connection, {
      chainId,
      name: name.toLowerCase(),
    });
    // Higher priority for earlier URLs (env vars and config)
    return { provider, priority: rpcUrls.length - index, weight: 1 };
  });

  return new ethers.providers.FallbackProvider(providers, 1); // Require at least 1 provider to succeed
};

export const getReadProvider = (chainId?: number): ethers.providers.Provider => {
  const resolvedChainId = chainId && networks[chainId] ? chainId : defaultNetwork.chainId;
  const cached = providers.get(resolvedChainId);
  if (cached) return cached;

  const config: NetworkConfig = networks[resolvedChainId] || defaultNetwork;
  const rpcUrls = getRpcUrls(resolvedChainId);
  if (!rpcUrls.length) {
    throw new Error(`Missing RPC URL for chain ${resolvedChainId}`);
  }

  // Use fallback provider if multiple URLs, otherwise single provider
  const provider =
    rpcUrls.length > 1
      ? createFallbackProvider(rpcUrls, config.chainId, config.name)
      : (() => {
          const connection: ethers.utils.ConnectionInfo = {
            url: rpcUrls[0],
            skipFetchSetup: true,
            timeout: 30_000,
          };
          return new ethers.providers.StaticJsonRpcProvider(connection, {
            chainId: config.chainId,
            name: config.name.toLowerCase(),
          });
        })();

  providers.set(resolvedChainId, provider);
  return provider;
};

export const resetReadProviders = (): void => {
  providers.clear();
  serverProviders.clear();
};

// Single-URL provider for server-side API routes (avoids FallbackProvider overhead).
// Prefers premium RPCs (Alchemy) when available; falls back to the first public URL.
const serverProviders = new Map<number, ethers.providers.Provider>();

export const getServerProvider = (chainId?: number): ethers.providers.Provider => {
  const resolvedChainId = chainId && networks[chainId] ? chainId : defaultNetwork.chainId;
  const cached = serverProviders.get(resolvedChainId);
  if (cached) return cached;

  // Pick a single premium RPC URL for fast server-side queries
  let url: string | undefined;
  if (resolvedChainId === arbitrumConfig.chainId) {
    url = process.env.ARBITRUM_URL || process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL;
  } else if (resolvedChainId === baseConfig.chainId) {
    url = process.env.BASE_URL || process.env.NEXT_PUBLIC_BASE_RPC_URL;
  }
  if (!url) {
    const rpcUrls = getRpcUrls(resolvedChainId);
    url = rpcUrls[0];
  }
  if (!url) throw new Error(`Missing RPC URL for chain ${resolvedChainId}`);

  const config: NetworkConfig = networks[resolvedChainId] || defaultNetwork;
  const connection: ethers.utils.ConnectionInfo = {
    url,
    skipFetchSetup: true,
    timeout: 30_000,
  };
  const provider = new ethers.providers.StaticJsonRpcProvider(connection, {
    chainId: config.chainId,
    name: config.name.toLowerCase(),
  });
  serverProviders.set(resolvedChainId, provider);
  return provider;
};
