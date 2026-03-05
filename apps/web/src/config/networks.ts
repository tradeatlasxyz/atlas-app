import { ethereumConfig } from "./ethereum";
import { polygonConfig } from "./polygon";
import { optimismConfig } from "./optimism";
import { arbitrumConfig } from "./arbitrum";
import { baseConfig } from "./base";

export type NetworkConfig = {
  chainId: number;
  name: string;
  factoryAddress: string;
  easySwapperAddress?: string;
  easySwapperV2Address?: string;
  vaultDepositForwarderAddress?: string;
  vaultWithdrawAndBridgeAddress?: string;
  acrossSpokePoolAddress?: string;
  referralRegistryAddress?: string;
  depositRouterAddress?: string;
  referralRewardPoolAddress?: string;
  governanceAddress?: string;
  assetHandlerAddress?: string;
  rpcUrl?: string;
  maxSupportedAssets: number;
  performanceFee: {
    maxNumerator: number;
    denominator: number;
    maxChange: number;
    changeDelaySeconds: number;
  };
  exitCooldownSeconds: number;
  features: string[];
  dapps: string[];
  blockExplorer: string;
  assets: {
    symbol: string;
    address: string;
    decimals: number;
    isDeposit: boolean;
    category: string;
  }[];
  // GMX V2 perps markets (Arbitrum only)
  gmxMarkets?: {
    symbol: string;
    address: string;
    description?: string;
  }[];
  gmxExchangeRouter?: string;
  gmxContractGuard?: string;
  pools?: { name: string; address: string; symbol: string }[];
  // Staking configuration
  stakingRewardsAddress?: string;
  stakingTokenAddress?: string;
  usdcAddress?: string;
  // Coming soon flag
  comingSoon?: boolean;
};

// ============================================================================
// ATLAS NETWORK CONFIGURATION
// ============================================================================
// Base + Arbitrum are supported UI networks for Atlas.
// ============================================================================

// Default network for Atlas
export const DEFAULT_CHAIN_ID = Number(process.env.NEXT_PUBLIC_DEFAULT_CHAIN_ID) || 42161;

export const networks: Record<number, NetworkConfig> = {
  8453: baseConfig as NetworkConfig,
  // Other networks remain defined for backend/reference usage.
  1: ethereumConfig as NetworkConfig,
  10: optimismConfig as NetworkConfig,
  42161: arbitrumConfig as NetworkConfig,
  137: polygonConfig as NetworkConfig,
};

// Network list exposed to the UI (Arbitrum + Base)
export const networkList = [arbitrumConfig, baseConfig] as NetworkConfig[];

// Default network configuration
export const defaultNetwork = (networks[DEFAULT_CHAIN_ID] || arbitrumConfig) as NetworkConfig;

// Network icons (SVG paths or URLs)
export const networkIcons: Record<number, string> = {
  8453: "/icons/base.svg",
  42161: "/icons/arbitrum.svg",
};

// DApp logos
export const dappLogos: Record<string, string> = {
  "1inch": "/dapps/1inch.svg",
  Aave: "/dapps/aave.svg",
  Aerodrome: "/dapps/aerodrome.svg",
  Compound: "/dapps/compound.svg",
  Fluid: "/dapps/fluid.svg",
  KyberSwap: "/dapps/kyberswap.svg",
  Odos: "/dapps/odos.svg",
  PancakeSwap: "/dapps/pancakeswap.svg",
  Pendle: "/dapps/pendle.svg",
  Toros: "/dapps/toros.svg",
  Uniswap: "/dapps/uniswap.svg",
  Velodrome: "/dapps/velodrome.svg",
};

// Asset categories
export const assetCategories = ["Crypto", "Lending", "Leverage", "Stablecoins", "Yield"] as const;

export type AssetCategory = (typeof assetCategories)[number];

// Helper to get network by chain ID
export const getNetworkConfig = (chainId: number): NetworkConfig | undefined => {
  return networks[chainId];
};

// Helper to get assets by category
export const getAssetsByCategory = (chainId: number, category: AssetCategory): NetworkConfig["assets"] => {
  const config = networks[chainId];
  if (!config) return [];
  return config.assets.filter((a) => a.category === category);
};

export { ethereumConfig, polygonConfig, optimismConfig, arbitrumConfig, baseConfig };
