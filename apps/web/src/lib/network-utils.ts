import { NetworkConfig, networks, defaultNetwork, baseConfig, arbitrumConfig } from "@/config/networks";

const NETWORK_ALIASES: Record<string, number> = {
  base: baseConfig.chainId,
  arbitrum: arbitrumConfig.chainId,
  arb: arbitrumConfig.chainId,
  arb1: arbitrumConfig.chainId,
  "arbitrum-one": arbitrumConfig.chainId,
  orb: arbitrumConfig.chainId,
};

const SUPPORTED_CHAIN_IDS = new Set([baseConfig.chainId, arbitrumConfig.chainId]);

export const resolveChainId = (value?: string | null): number => {
  if (!value) return defaultNetwork.chainId;
  const normalized = value.trim().toLowerCase();
  if (normalized in NETWORK_ALIASES) {
    return NETWORK_ALIASES[normalized];
  }
  const parsed = Number(normalized);
  if (Number.isFinite(parsed)) {
    return parsed;
  }
  return defaultNetwork.chainId;
};

export const resolveNetworkConfig = (value?: string | null): NetworkConfig => {
  const chainId = resolveChainId(value);
  return networks[chainId] || defaultNetwork;
};

export const isSupportedChainId = (chainId: number): boolean => {
  return SUPPORTED_CHAIN_IDS.has(chainId);
};

export const getSupportedChainIds = (): number[] => {
  return Array.from(SUPPORTED_CHAIN_IDS.values());
};
