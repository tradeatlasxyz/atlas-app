import { ethers } from "ethers";
import { Dhedge, Network } from "@dhedge/v2-sdk";
import { getReadProvider, getServerProvider } from "@/lib/network-provider";
import { defaultNetwork } from "@/config/networks";

// ============================================================================
// ATLAS READ-ONLY PROVIDER
// ============================================================================
// This module provides read-only access to supported networks for querying
// vault data, compositions, and other on-chain information.
// ============================================================================

const DHEDGE_NETWORKS: Record<number, Network> = {
  8453: Network.BASE,
  42161: Network.ARBITRUM,
};
const providerCache = new Map<number, ethers.providers.Provider>();
const dhedgeCache = new Map<number, Dhedge>();

const resolveChainId = (chainId?: number) => {
  return chainId ?? defaultNetwork.chainId;
};

const getProvider = (chainId?: number) => {
  const resolved = resolveChainId(chainId);
  const cached = providerCache.get(resolved);
  if (cached) return cached;
  const provider = getReadProvider(resolved);
  providerCache.set(resolved, provider);
  return provider;
};

// Create a dummy wallet for read-only operations (Dhedge SDK requires Wallet type)
// This wallet is never used to sign transactions, only for read operations
export const getReadOnlyWallet = (chainId?: number): ethers.Wallet => {
  const provider = getProvider(chainId);
  const pk =
    process.env.NEXT_PUBLIC_READONLY_WALLET_PRIVATE_KEY ||
    // Deterministic dummy key for read-only use; never used to sign
    "0x0000000000000000000000000000000000000000000000000000000000000001";
  return new ethers.Wallet(pk, provider);
};

// Helper to create Dhedge instance for read-only operations on supported networks
export const getDhedgeReadOnly = (chainId?: number): Dhedge => {
  const resolved = resolveChainId(chainId);
  const cached = dhedgeCache.get(resolved);
  if (cached) return cached;
  const wallet = getReadOnlyWallet(resolved);
  const network = DHEDGE_NETWORKS[resolved] || Network.BASE;
  const dhedge = new Dhedge(wallet, network);
  dhedgeCache.set(resolved, dhedge);
  return dhedge;
};

// Export provider for direct ethers usage
export { getProvider };

// Re-export getServerProvider for API routes that need fast single-URL provider
export { getServerProvider };
