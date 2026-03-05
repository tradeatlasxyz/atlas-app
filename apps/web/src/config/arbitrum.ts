import dhedgeArbitrumAssets from "./dhedge-arbitrum-assets.json";

type DhedgeAsset = {
  assetName: string;
  assetAddress: string;
  assetType: string;
};

const EXCLUDED_ASSET_NAMES = new Set([
  "Aave Lending Pool V3",
  "EasySwapperV2 Unrolled Assets",
  "Uniswap V3 NFT Position Manager",
  "Ramses CL NFT Position Manager",
  "Pancakeswap NonfungiblePositionManager",
]);

const STABLECOIN_NAMES = new Set(["USDC", "USDC NATIVE", "USDT", "DAI", "FRAX", "MIM", "USDS"]);

const YIELD_NAMES = new Set(["WRAPPED LIQUID STAKED ETHER", "WRAPPED OETH", "WEETH", "SUSDS"]);

const SYMBOL_OVERRIDES: Record<string, string> = {
  USDC: "USDCe",
  "USDC Native": "USDC",
  "Wrapped liquid staked Ether": "wstETH",
  "Wrapped OETH": "woETH",
  "Wrapped SOL": "SOL",
  cUSDCv3: "Compound USDC",
  cWETHv3: "Compound WETH",
  "Fluid USDC": "Fluid USDC",
  "Fluid WETH": "Fluid WETH",
  "Fluid USDT": "Fluid USDT",
  "Fluid sUSDS": "Fluid sUSDS",
  "Toros Ethereum Bull 3X": "ETHBULL3X",
  "Toros Bitcoin Bull 3X": "BTCBULL3X",
  "Toros Bitcoin Bear 1X": "BTCBEAR1X",
  "Toros Bitcoin Bull 2X": "BTCBULL2X",
  "Toros Ethereum Bull 2X": "ETHBULL2X",
  "Toros Ethereum Bear 1X": "ETHBEAR1X",
  "Toros Solana 1X": "SOL1X",
  "Toros Sui 1X": "SUI1X",
  "Toros Doge 1X": "DOGE1X",
  "Toros XRP 1X": "XRP1X",
};

const DECIMALS_BY_SYMBOL = new Map<string, number>([
  ["USDC", 6],
  ["USDCe", 6],
  ["USDT", 6],
  ["DAI", 18],
  ["FRAX", 18],
  ["MIM", 18],
  ["USDS", 18],
  ["WETH", 18],
  ["WBTC", 8],
  ["Compound USDC", 6],
  ["Fluid USDC", 6],
  ["Fluid USDT", 6],
]);

// NOTE: WETH is intentionally NOT a deposit asset.
// WETH is held by the vault only for GMX execution fees (~0.0001 ETH per trade).
// The manager funds WETH via direct transfer (no shares minted) — see VaultTradingSetup.
// Investors deposit USDC (the trading collateral) and receive vault shares.
const DEPOSIT_SYMBOLS = new Set(["USDC", "USDCe", "USDT", "DAI", "FRAX", "MIM", "USDS"]);

const resolveCategory = (assetName: string) => {
  const upper = assetName.toUpperCase();
  if (upper.startsWith("TOROS") || upper.startsWith("GMX MARKET") || upper.includes("OPTIONS MARKET")) {
    return "Leverage";
  }
  if (
    upper.startsWith("CUSDCV3") ||
    upper.startsWith("CWETHV3") ||
    upper.startsWith("FLUID") ||
    upper.includes("AAVE") ||
    upper.includes("COMPOUND")
  ) {
    return "Lending";
  }
  if (YIELD_NAMES.has(upper)) {
    return "Yield";
  }
  if (STABLECOIN_NAMES.has(upper)) {
    return "Stablecoins";
  }
  return "Crypto";
};

const resolveSymbol = (assetName: string) => SYMBOL_OVERRIDES[assetName] || assetName;

const resolveDecimals = (symbol: string) => DECIMALS_BY_SYMBOL.get(symbol) ?? 18;

const buildArbitrumAssets = () => {
  const rawAssets = dhedgeArbitrumAssets as DhedgeAsset[];
  return rawAssets
    .filter((asset) => !EXCLUDED_ASSET_NAMES.has(asset.assetName))
    .filter((asset) => !asset.assetName.startsWith("GMX Market"))
    .map((asset) => {
      const symbol = resolveSymbol(asset.assetName);
      const category = resolveCategory(asset.assetName);
      return {
        symbol,
        address: asset.assetAddress,
        decimals: resolveDecimals(symbol),
        isDeposit: DEPOSIT_SYMBOLS.has(symbol),
        category,
      };
    });
};

export const arbitrumConfig = {
  chainId: 42161,
  name: "Arbitrum",
  // Atlas PoolFactory on Arbitrum (DEPLOYED)
  // Note: GMX V2 is the primary perps venue on Arbitrum (Base Synthetix V3 perps deprecated)
  factoryAddress: process.env.NEXT_PUBLIC_ARBITRUM_FACTORY_ADDRESS || "0xC24511f3dc221D0F13b211495Ce5b44ee6D99bcE", // Atlas PoolFactory
  maxSupportedAssets: 10,
  performanceFee: {
    maxNumerator: 5000,
    denominator: 10000,
    maxChange: 1000,
    changeDelaySeconds: 4 * 7 * 24 * 60 * 60,
  },
  exitCooldownSeconds: 24 * 60 * 60,
  features: ["Spot Trading", "Lending & Borrowing", "Liquidity Provision", "Leverage", "Perpetuals (GMX)"],
  dapps: ["1inch", "Aave", "Balancer", "Compound", "GMX", "KyberSwap", "Odos", "Ramses", "Toros", "Uniswap"],
  blockExplorer: "https://arbiscan.io",
  // EasySwapper for flexible deposits (if deployed)
  easySwapperAddress: process.env.NEXT_PUBLIC_ARBITRUM_EASYSWAPPER_ADDRESS || undefined,
  // EasySwapperV2 for advanced swaps (deployed; env can override per environment)
  easySwapperV2Address:
    process.env.NEXT_PUBLIC_ARBITRUM_EASYSWAPPERV2_ADDRESS || "0x40381b4b154D7223aD0D6E2160b5Ce536F239634",
  // Across bridge infra (deployed)
  acrossSpokePoolAddress:
    process.env.NEXT_PUBLIC_ARBITRUM_SPOKE_POOL_ADDRESS || "0xe35e9842fceaCA96570B734083f4a58e8F7C5f2A",
  vaultDepositForwarderAddress: process.env.NEXT_PUBLIC_ARBITRUM_VAULT_DEPOSIT_FORWARDER_ADDRESS || undefined,
  vaultWithdrawAndBridgeAddress: process.env.NEXT_PUBLIC_ARBITRUM_VAULT_WITHDRAW_AND_BRIDGE_ADDRESS || undefined,
  // Referral contracts (deployed; env can override per environment)
  referralRegistryAddress:
    process.env.NEXT_PUBLIC_ARBITRUM_REFERRAL_REGISTRY_ADDRESS || "0xe4C09BD7bB5F9fC6b5286b2d26DB9eCc90bf703f",
  depositRouterAddress:
    process.env.NEXT_PUBLIC_ARBITRUM_DEPOSIT_ROUTER_ADDRESS || "0x9923aDa42253CD38ad34F69902951649df2dD1d2",
  referralRewardPoolAddress:
    process.env.NEXT_PUBLIC_ARBITRUM_REFERRAL_REWARD_POOL_ADDRESS || "0xF62E0b46292D6255B7500fDA6FdDcDd1C593Ea68",
  // Governance contract (if deployed)
  governanceAddress: process.env.NEXT_PUBLIC_ARBITRUM_GOVERNANCE_ADDRESS || undefined,
  // AssetHandler for price feeds (if deployed)
  assetHandlerAddress: process.env.NEXT_PUBLIC_ARBITRUM_ASSETHANDLER_ADDRESS || undefined,
  // GMX V2 perps configuration
  gmxExchangeRouter: "0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41",
  // NEW: Deployed with vault 0x0F341D564D91257cB4D885625F66B31320274C5E whitelisted
  // Requires Governance.setContractGuard() by protocol owner to activate
  gmxContractGuard: "0x34e7B6Bcc7f023746514f678Eef4f1c31a604b6B",
  // Staking configuration (if deployed)
  stakingRewardsAddress:
    process.env.NEXT_PUBLIC_ARBITRUM_STAKING_REWARDS_ADDRESS || "0x759037255984bE40D4CC78424CA43e2Df081679C",
  // ATLAS staking token (test token - deployed on Arbitrum)
  stakingTokenAddress:
    process.env.NEXT_PUBLIC_ARBITRUM_STAKING_TOKEN_ADDRESS || "0x9ae286d3bf0C29e4199877bFfE9cc5648A76Fb8B",
  // USDC rewards token (native USDC on Arbitrum)
  usdcAddress: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  pools: process.env.NEXT_PUBLIC_ARBITRUM_TRADING_SCIENTIST_VAULT_ADDRESS
    ? [
        {
          name: process.env.NEXT_PUBLIC_ARBITRUM_TRADING_SCIENTIST_VAULT_NAME || "Trading Scientist Vault",
          address: process.env.NEXT_PUBLIC_ARBITRUM_TRADING_SCIENTIST_VAULT_ADDRESS,
          symbol: process.env.NEXT_PUBLIC_ARBITRUM_TRADING_SCIENTIST_VAULT_SYMBOL || "TSV",
        },
      ]
    : [],
  // Assets whitelisted on dHEDGE Arbitrum factory (from dHEDGE Assets list)
  assets: buildArbitrumAssets(),
  gmxMarkets: [
    {
      symbol: "BTC/USD (WBTC-USDC)",
      address: "0x47c031236e19d024b42f8AE6780E44A573170703",
      description: "GMX V2 market",
    },
    {
      symbol: "ETH/USD (WETH-USDC)",
      address: "0x70d95587d40A2caf56bd97485aB3Eec10Bee6336",
      description: "GMX V2 market",
    },
    {
      symbol: "SOL/USD (WSOL-USDC)",
      address: "0x09400D9DB990D5ed3f35D7be61DfAEB900Af03C9",
      description: "GMX V2 market",
    },
  ],
};
