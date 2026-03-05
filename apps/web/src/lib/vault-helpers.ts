/**
 * Vault creation helpers for strategy deployment
 * Maps strategy parameters to vault configuration
 */

import type { StrategyResult } from "./strategy-api";
import { networks, type NetworkConfig } from "@/config/networks";

/**
 * Asset symbol mapping from strategy assets to on-chain token addresses
 * Strategy uses: BTC, ETH, SOL, MULTI
 * On-chain uses: cbBTC/WBTC, WETH, (SOL not available), multiple assets
 */
const ASSET_SYMBOL_MAPPING: Record<number, Record<string, string[]>> = {
  // Base network (chainId: 8453)
  8453: {
    BTC: ["cbBTC"], // Coinbase wrapped BTC
    ETH: ["WETH"], // Wrapped ETH
    SOL: [], // Not available on Base
    MULTI: ["WETH", "cbBTC", "USDC"], // Default multi-asset set
  },
  // Arbitrum network (chainId: 42161)
  42161: {
    BTC: ["WBTC"], // Wrapped BTC
    ETH: ["WETH"], // Wrapped ETH
    SOL: [], // Not available on Arbitrum
    MULTI: ["WETH", "WBTC", "USDC"], // Default multi-asset set
  },
};

/**
 * Map a strategy asset symbol to on-chain token addresses for a specific network
 *
 * @param asset - Strategy asset symbol (BTC, ETH, SOL, MULTI)
 * @param chainId - Network chain ID
 * @returns Array of token addresses, or empty array if not available
 */
export function mapStrategyAssetToAddresses(
  asset: string,
  chainId: number
): string[] {
  const networkConfig = networks[chainId];
  if (!networkConfig) {
    console.warn(`Network ${chainId} not found`);
    return [];
  }

  const symbolMapping = ASSET_SYMBOL_MAPPING[chainId];
  if (!symbolMapping) {
    console.warn(`No asset mapping for network ${chainId}`);
    return [];
  }

  const targetSymbols = symbolMapping[asset] || [];
  if (targetSymbols.length === 0) {
    console.warn(`Asset ${asset} not available on network ${chainId}`);
    return [];
  }

  // Find addresses for the target symbols
  const addresses: string[] = [];
  for (const symbol of targetSymbols) {
    const assetConfig = networkConfig.assets.find(
      (a) => a.symbol.toUpperCase() === symbol.toUpperCase()
    );
    if (assetConfig) {
      addresses.push(assetConfig.address);
    } else {
      console.warn(`Asset ${symbol} not found in network ${chainId} config`);
    }
  }

  return addresses;
}

/**
 * Get the primary asset address for a strategy (first mapped asset)
 *
 * @param asset - Strategy asset symbol
 * @param chainId - Network chain ID
 * @returns Token address or null if not available
 */
export function mapStrategyAssetToAddress(
  asset: string,
  chainId: number
): string | null {
  const addresses = mapStrategyAssetToAddresses(asset, chainId);
  return addresses[0] || null;
}

/**
 * Get the on-chain symbol for a strategy asset
 *
 * @param asset - Strategy asset symbol (BTC, ETH, etc.)
 * @param chainId - Network chain ID
 * @returns On-chain symbol or original if not mapped
 */
export function getOnChainAssetSymbol(asset: string, chainId: number): string {
  const symbolMapping = ASSET_SYMBOL_MAPPING[chainId];
  if (!symbolMapping) return asset;

  const targetSymbols = symbolMapping[asset];
  if (!targetSymbols || targetSymbols.length === 0) return asset;

  return targetSymbols[0];
}

/**
 * Generate a vault name from a strategy result
 *
 * @param result - Strategy result from generation
 * @returns Generated vault name (e.g., "BTC 15m Momentum Strategy")
 */
export function generateVaultNameFromStrategy(result: StrategyResult): string {
  const { params } = result;

  // Map strategy type to readable name
  const strategyTypeNames: Record<string, string> = {
    trend: "Trend",
    meanReversion: "Mean Reversion",
    momentum: "Momentum",
    hybrid: "Hybrid",
  };

  const typeName = params.strategyType
    ? strategyTypeNames[params.strategyType] || "AI"
    : "AI";

  // Format: "BTC 15m Momentum Strategy" or "ETH 1H Trend Strategy"
  return `${params.asset} ${params.timeframe} ${typeName} Strategy`;
}

/**
 * Generate a vault symbol from a strategy result
 *
 * @param result - Strategy result from generation
 * @returns Generated vault symbol (e.g., "BTC15M", "ETH1H")
 */
export function generateVaultSymbolFromStrategy(
  result: StrategyResult
): string {
  const { params } = result;

  // Remove any special characters and combine asset + timeframe
  const timeframeClean = params.timeframe.replace(/[^a-zA-Z0-9]/g, "");

  // Format: "BTC15M", "ETH1H", "SOL4H"
  return `${params.asset}${timeframeClean}`.toUpperCase();
}

/**
 * Check if a strategy asset is available on a network
 *
 * @param asset - Strategy asset symbol
 * @param chainId - Network chain ID
 * @returns true if the asset can be mapped to on-chain tokens
 */
export function isStrategyAssetAvailable(
  asset: string,
  chainId: number
): boolean {
  const addresses = mapStrategyAssetToAddresses(asset, chainId);
  return addresses.length > 0;
}

/**
 * Get recommended network for a strategy asset
 * Returns the network where the asset is best supported
 *
 * @param asset - Strategy asset symbol
 * @returns Recommended chain ID
 */
export function getRecommendedNetworkForAsset(asset: string): number {
  // Base is preferred for most assets due to lower fees
  if (isStrategyAssetAvailable(asset, 8453)) {
    return 8453; // Base
  }
  if (isStrategyAssetAvailable(asset, 42161)) {
    return 42161; // Arbitrum
  }
  // Default to Base
  return 8453;
}

/**
 * Interface for pre-filled vault data passed to CreateVaultModal
 */
export interface VaultInitialData {
  vaultName: string;
  vaultSymbol: string;
  selectedAssets: string[];
  strategyId?: string;
  strategyParams?: {
    asset: string;
    timeframe: string;
    risk: string;
    strategyType?: string;
  };
}

/**
 * Generate initial vault data from a strategy result
 *
 * @param result - Strategy result from generation
 * @param chainId - Target network chain ID
 * @returns VaultInitialData for pre-filling CreateVaultModal
 */
export function generateVaultInitialData(
  result: StrategyResult,
  chainId: number
): VaultInitialData {
  return {
    vaultName: generateVaultNameFromStrategy(result),
    vaultSymbol: generateVaultSymbolFromStrategy(result),
    selectedAssets: mapStrategyAssetToAddresses(result.params.asset, chainId),
    strategyId: result.id,
    strategyParams: {
      asset: result.params.asset,
      timeframe: result.params.timeframe,
      risk: result.params.risk,
      strategyType: result.params.strategyType,
    },
  };
}

/**
 * Store strategy-vault mapping in localStorage (MVP solution)
 * This allows the UI to show "View Vault" links for deployed strategies
 *
 * @param strategyId - Strategy ID
 * @param vaultAddress - Deployed vault address
 */
export function storeStrategyVaultMapping(
  strategyId: string,
  vaultAddress: string
): void {
  if (typeof window === "undefined") return;

  const key = `strategy-${strategyId}-vault`;
  localStorage.setItem(key, vaultAddress);

  // Also store in a list for easy lookup
  const mappingsKey = "strategy-vault-mappings";
  const existingMappings = JSON.parse(
    localStorage.getItem(mappingsKey) || "[]"
  ) as Array<{ strategyId: string; vaultAddress: string; deployedAt: string }>;

  // Remove existing mapping for this strategy if exists
  const filtered = existingMappings.filter((m) => m.strategyId !== strategyId);
  filtered.push({
    strategyId,
    vaultAddress,
    deployedAt: new Date().toISOString(),
  });

  localStorage.setItem(mappingsKey, JSON.stringify(filtered));
}

/**
 * Get vault address for a strategy from localStorage
 *
 * @param strategyId - Strategy ID
 * @returns Vault address or null if not found
 */
export function getVaultForStrategy(strategyId: string): string | null {
  if (typeof window === "undefined") return null;

  const key = `strategy-${strategyId}-vault`;
  return localStorage.getItem(key);
}

/**
 * Get all strategy-vault mappings from localStorage
 *
 * @returns Array of mappings
 */
export function getAllStrategyVaultMappings(): Array<{
  strategyId: string;
  vaultAddress: string;
  deployedAt: string;
}> {
  if (typeof window === "undefined") return [];

  const mappingsKey = "strategy-vault-mappings";
  return JSON.parse(localStorage.getItem(mappingsKey) || "[]");
}
