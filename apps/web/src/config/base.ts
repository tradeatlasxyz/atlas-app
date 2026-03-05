// ============================================================================
// ATLAS AI BASE NETWORK CONFIGURATION
// ============================================================================
// This config uses Atlas's deployed contracts on Base.
// Contract addresses are from published deployment versions files.
// Deployed: January 2026
// ============================================================================

export const baseConfig = {
  chainId: 8453,
  name: "Base",
  comingSoon: true,
  // Atlas PoolFactory on Base (deployed)
  factoryAddress: process.env.NEXT_PUBLIC_BASE_FACTORY_ADDRESS || "0x7867D0F66cC4042C818b57022f4Db585A8f314b3",
  // EasySwapper for flexible deposits (deployed)
  easySwapperAddress: process.env.NEXT_PUBLIC_BASE_EASYSWAPPER_ADDRESS || "0x3BCf370a4e1bbFF60B17D6Ce3eC55Ea9363f4D3c",
  // EasySwapperV2 for advanced swaps (deployed)
  easySwapperV2Address: process.env.NEXT_PUBLIC_BASE_EASYSWAPPERV2_ADDRESS || "0x7b8FFA0De68c9d3D8f690a11593e8A953523595c",
  // Across bridge infra (deployed)
  acrossSpokePoolAddress:
    process.env.NEXT_PUBLIC_BASE_SPOKE_POOL_ADDRESS || "0x09aea4b2242abC8bb4BB78D537A67a245A7bEC64",
  // Referral contracts (deployed February 2026)
  referralRegistryAddress:
    process.env.NEXT_PUBLIC_BASE_REFERRAL_REGISTRY_ADDRESS || "0x900239Db8A4d6882AB982C7cf4F889c9Ae987b2e",
  depositRouterAddress:
    process.env.NEXT_PUBLIC_BASE_DEPOSIT_ROUTER_ADDRESS || "0x5626e3eFb4BF747A6e2496756d3c9FC505Ab8756",
  referralRewardPoolAddress:
    process.env.NEXT_PUBLIC_BASE_REFERRAL_REWARD_POOL_ADDRESS || "0x3585Db980fb4c9eB99069faFD52b4FDE844337ee",
  // Governance contract (deployed)
  governanceAddress: process.env.NEXT_PUBLIC_BASE_GOVERNANCE_ADDRESS || "0xc94020a7c2E84Ad5cC149f46f1aC5bc99261d899",
  // AssetHandler for price feeds (deployed)
  assetHandlerAddress: process.env.NEXT_PUBLIC_BASE_ASSETHANDLER_ADDRESS || "0x920d814394119b66A1B05Cd94e927cF05e04B1dC",
  // Pool logic templates (deployed - from versions.json)
  poolLogicAddress: "0x974e457d77eB13eDcA36Ef1f86781b49f3fa4aDB",
  poolManagerLogicAddress: "0x705138Fc3151503Db8e4F53dA1579dd784a26589",
  // Supporting contracts (deployed)
  superSwapperAddress: "0xeDBa8E046859EeF4b3f9A982115ED5bE1bd28c55",
  withdrawalVaultAddress: "0xA954C68629c6Ee74A742971019a3F131370f8A1b",
  nftTrackerAddress: "0xB88E07e553c544C9195f82ab2e2763D3d4C10FaD",
  slippageAccumulatorAddress: "0xB1aB8080Cf6319390562305DB64B747FE5a7dd3F",
  pools: [],
  // Guards (deployed)
  erc20GuardAddress: "0x3D4b372f894BbbC4Feb433D440d383E7De5aF7F6",
  oneInchV6GuardAddress: "0x0D082571525aDef0aF48c6c03650c3137f1C774f",
  // Synthetix V3 Guards (deployed January 2026)
  synthetixV3PerpsMarketGuardAddress: "0x7376B87BE07856c989087A7f4B7CE9C8E25D661c",
  synthetixV3SpotMarketGuardAddress: "0xfc329Dfa5321b89b59e3727144FC17E65c7471C1",
  synthetixV3AssetGuardAddress: "0x54FbBC12994d797a7294794b31A51CDb61A22720",
  synthetixV3PerpsAssetGuardAddress: "0x17F216e40991feE104c5820B5c8fBcdC0528d830",
  // Staking Rewards contract (deployed)
  stakingRewardsAddress: process.env.NEXT_PUBLIC_STAKING_REWARDS_ADDRESS || "0x77b129571D50d236052cC9A211F18C23DD065182",
  // ATLAS staking token (test token - deployed)
  stakingTokenAddress: process.env.NEXT_PUBLIC_STAKING_TOKEN_ADDRESS || "0x0000000000000000000000000000000000000003",
  // USDC rewards token (same as deposit asset)
  usdcAddress: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  maxSupportedAssets: 10,
  performanceFee: {
    maxNumerator: 5000,
    denominator: 10000,
    maxChange: 1000,
    changeDelaySeconds: 4 * 7 * 24 * 60 * 60,
  },
  exitCooldownSeconds: 24 * 60 * 60,
  features: ["Spot Trading", "Lending & Borrowing", "Liquidity Provision", "Perpetuals Trading"],
  dapps: ["1inch", "Aave", "Aerodrome", "Compound", "Fluid", "KyberSwap", "Odos", "PancakeSwap", "Synthetix V3"],
  blockExplorer: "https://basescan.org",
  // RPC URL for Base network
  rpcUrl: process.env.NEXT_PUBLIC_BASE_RPC_URL || "https://mainnet.base.org",
  assets: [
    { symbol: "USDC", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6, isDeposit: true, category: "Stablecoins" },
    { symbol: "USDbC", address: "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA", decimals: 6, isDeposit: true, category: "Stablecoins" },
    { symbol: "DAI", address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", decimals: 18, isDeposit: true, category: "Stablecoins" },
    { symbol: "WETH", address: "0x4200000000000000000000000000000000000006", decimals: 18, isDeposit: true, category: "Crypto" },
    { symbol: "cbETH", address: "0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22", decimals: 18, isDeposit: false, category: "Yield" },
    { symbol: "rETH", address: "0xB6fe221Fe9EeF5aBa221c348bA20A1Bf5e73624c", decimals: 18, isDeposit: false, category: "Yield" },
    { symbol: "cbBTC", address: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", decimals: 8, isDeposit: true, category: "Crypto" },
    { symbol: "wstETH", address: "0xc1CBa3fCea344f92D9239c08C0568f6F2F0ee452", decimals: 18, isDeposit: false, category: "Yield" },
    // Synthetix V3 assets (for perps trading)
    { symbol: "snxUSD", address: "0x09d51516F38980035153a554c26Df3C6f51a23C3", decimals: 18, isDeposit: false, category: "Synthetix" },
    { symbol: "sUSDC", address: "0xC74eA762cF06c9151cE074E6a569a5945b6302E7", decimals: 18, isDeposit: false, category: "Synthetix" },
  ],
  // Synthetix V3 addresses (Base mainnet)
  synthetixV3: {
    core: "0x32C222A9A159782aFD7529c87FA34b96CA72C696",
    spotMarket: "0x18141523403e2595D31b22604AcB8Fc06a4CaA61",
    perpsMarket: "0x0A2AF931eFFd34b81ebcc57E3d3c9B1E1dE1C9Ce",
    accountNFT: "0x63f4Dd0434BEB5baeCD27F3778a909278d8cf5b8",
    perpsAccountNFT: "0xcb68b813210afa0373f076239ad4803f8809e8cf",
  },
};
