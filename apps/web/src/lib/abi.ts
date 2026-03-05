export const poolLogicAbi = [
  {
    "inputs": [{ "internalType": "uint256", "name": "_fundTokenAmount", "type": "uint256" }],
    "name": "withdraw",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "privatePool",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_depositor", "type": "address" }],
    "name": "getExitRemainingCooldown",
    "outputs": [{ "internalType": "uint256", "name": "remaining", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "_asset", "type": "address" },
      { "internalType": "uint256", "name": "_amount", "type": "uint256" }
    ],
    "name": "deposit",
    "outputs": [{ "internalType": "uint256", "name": "liquidityMinted", "type": "uint256" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "account", "type": "address" }],
    "name": "balanceOf",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "decimals",
    "outputs": [{ "internalType": "uint8", "name": "", "type": "uint8" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "poolManagerLogic",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "target", "type": "address" },
      { "internalType": "bytes", "name": "data", "type": "bytes" }
    ],
    "name": "execTransaction",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "target", "type": "address" },
      { "internalType": "bytes", "name": "data", "type": "bytes" },
      { "internalType": "uint256", "name": "value", "type": "uint256" }
    ],
    "name": "execTransactionWithValue",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
] as const;

export const easySwapperV2Abi = [
  {
    inputs: [
      { internalType: "address", name: "_dHedgeVault", type: "address" },
      { internalType: "address", name: "_vaultDepositToken", type: "address" },
      { internalType: "uint256", name: "_depositAmount", type: "uint256" }
    ],
    name: "depositQuote",
    outputs: [
      { internalType: "uint256", name: "expectedAmountReceived", type: "uint256" }
    ],
    stateMutability: "view",
    type: "function"
  },
  {
    inputs: [
      { internalType: "address", name: "_dHedgeVault", type: "address" },
      { internalType: "address", name: "_vaultDepositToken", type: "address" },
      { internalType: "uint256", name: "_depositAmount", type: "uint256" },
      { internalType: "uint256", name: "_expectedAmountReceived", type: "uint256" }
    ],
    name: "deposit",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function"
  }
] as const;

export const referralRegistryAbi = [
  {
    inputs: [{ internalType: "bytes32", name: "_code", type: "bytes32" }],
    name: "registerCode",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    name: "codeOwners",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_affiliate", type: "address" }],
    name: "getAffiliateCodes",
    outputs: [{ internalType: "bytes32[]", name: "", type: "bytes32[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    name: "frozenCodes",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "isHandler",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_vault", type: "address" },
      { internalType: "address", name: "_trader", type: "address" },
    ],
    name: "getTraderReferralInfo",
    outputs: [
      { internalType: "bytes32", name: "code", type: "bytes32" },
      { internalType: "address", name: "referrer", type: "address" },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

export const depositRouterAbi = [
  {
    inputs: [
      { internalType: "address", name: "_vault", type: "address" },
      { internalType: "address", name: "_depositAsset", type: "address" },
      { internalType: "uint256", name: "_amount", type: "uint256" },
      { internalType: "bytes32", name: "_referralCode", type: "bytes32" },
      { internalType: "uint256", name: "_expectedAmountReceived", type: "uint256" },
    ],
    name: "depositWithReferral",
    outputs: [{ internalType: "uint256", name: "shares", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_nextThreshold", type: "uint256" }],
    name: "setMinQualifyingDeposit",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export const acrossV3SpokePoolAbi = [
  {
    inputs: [
      { internalType: "address", name: "depositor", type: "address" },
      { internalType: "address", name: "recipient", type: "address" },
      { internalType: "address", name: "inputToken", type: "address" },
      { internalType: "address", name: "outputToken", type: "address" },
      { internalType: "uint256", name: "inputAmount", type: "uint256" },
      { internalType: "uint256", name: "outputAmount", type: "uint256" },
      { internalType: "uint256", name: "destinationChainId", type: "uint256" },
      { internalType: "address", name: "exclusiveRelayer", type: "address" },
      { internalType: "uint32", name: "quoteTimestamp", type: "uint32" },
      { internalType: "uint32", name: "fillDeadline", type: "uint32" },
      { internalType: "uint32", name: "exclusivityDeadline", type: "uint32" },
      { internalType: "bytes", name: "message", type: "bytes" },
    ],
    name: "depositV3",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
] as const;

export const vaultWithdrawAndBridgeAbi = [
  {
    inputs: [
      { internalType: "address", name: "vault", type: "address" },
      { internalType: "uint256", name: "shareAmount", type: "uint256" },
      { internalType: "address", name: "baseRecipient", type: "address" },
      { internalType: "uint256", name: "minUsdcOut", type: "uint256" },
      { internalType: "uint256", name: "bridgeOutputAmount", type: "uint256" },
      { internalType: "uint32", name: "quoteTimestamp", type: "uint32" },
      { internalType: "uint32", name: "fillDeadline", type: "uint32" },
    ],
    name: "withdrawAndBridge",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export const referralRewardPoolAbi = [
  {
    inputs: [{ internalType: "address", name: "_referrer", type: "address" }],
    name: "getClaimableInfo",
    outputs: [
      { internalType: "uint256", name: "claimable", type: "uint256" },
      { internalType: "uint256", name: "cooldownEndsAt", type: "uint256" },
      { internalType: "uint256", name: "cooldownRemaining", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "claim",
    outputs: [{ internalType: "uint256", name: "amount", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export const poolManagerLogicAbi = [
  {
    "inputs": [],
    "name": "trader",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "manager",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_asset", "type": "address" }],
    "name": "isSupportedAsset",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_asset", "type": "address" }],
    "name": "isDepositAsset",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getSupportedAssets",
    "outputs": [
      {
        "components": [
          { "internalType": "address", "name": "asset", "type": "address" },
          { "internalType": "bool", "name": "isDeposit", "type": "bool" }
        ],
        "internalType": "struct IHasSupportedAsset.Asset[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "manager",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getDepositAssets",
    "outputs": [{ "internalType": "address[]", "name": "", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_member", "type": "address" }],
    "name": "isMemberAllowed",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_newTrader", "type": "address" }],
    "name": "setTrader",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "mintManagerFee",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "uint256", "name": "_performanceFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_managerFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_entryFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_exitFeeNumerator", "type": "uint256" }
    ],
    "name": "announceFeeIncrease",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "commitFeeIncrease",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "components": [
          { "internalType": "address", "name": "asset", "type": "address" },
          { "internalType": "bool", "name": "isDeposit", "type": "bool" }
        ],
        "internalType": "struct IHasSupportedAsset.Asset[]",
        "name": "_addAssets",
        "type": "tuple[]"
      },
      { "internalType": "address[]", "name": "_removeAssets", "type": "address[]" }
    ],
    "name": "changeAssets",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "announcedFeeIncreaseTimestamp",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "announcedPerformanceFeeNumerator",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "announcedManagerFeeNumerator",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "announcedEntryFeeNumerator",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "announcedExitFeeNumerator",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "components": [
          { "internalType": "address", "name": "asset", "type": "address" },
          { "internalType": "bool", "name": "isDeposit", "type": "bool" }
        ],
        "internalType": "struct IHasSupportedAsset.Asset[]",
        "name": "_addAssets",
        "type": "tuple[]"
      },
      { "internalType": "address[]", "name": "_removeAssets", "type": "address[]" }
    ],
    "name": "changeAssets",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
] as const;

export const erc20Abi = [
  {
    "inputs": [
      { "internalType": "address", "name": "spender", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" }
    ],
    "name": "approve",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "to", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" }
    ],
    "name": "transfer",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "account", "type": "address" }],
    "name": "balanceOf",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "owner", "type": "address" },
      { "internalType": "address", "name": "spender", "type": "address" }
    ],
    "name": "allowance",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
] as const;

// Atlas PoolFactory ABI - Complete ABI for both Base and Arbitrum Atlas factories
// Both use 8-param createFund with the same FundCreated event signature
export const poolFactoryAbi = [
  // === Events ===
  {
    "anonymous": false,
    "inputs": [
      { "indexed": false, "internalType": "address", "name": "fundAddress", "type": "address" },
      { "indexed": false, "internalType": "bool", "name": "isPoolPrivate", "type": "bool" },
      { "indexed": false, "internalType": "string", "name": "fundName", "type": "string" },
      { "indexed": false, "internalType": "string", "name": "managerName", "type": "string" },
      { "indexed": false, "internalType": "address", "name": "manager", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "time", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "performanceFeeNumerator", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "managerFeeNumerator", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "managerFeeDenominator", "type": "uint256" }
    ],
    "name": "FundCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [{ "indexed": false, "internalType": "address", "name": "proxy", "type": "address" }],
    "name": "ProxyCreated",
    "type": "event"
  },
  // === Core Functions ===
  {
    "inputs": [
      { "internalType": "bool", "name": "_privatePool", "type": "bool" },
      { "internalType": "address", "name": "_manager", "type": "address" },
      { "internalType": "string", "name": "_managerName", "type": "string" },
      { "internalType": "string", "name": "_fundName", "type": "string" },
      { "internalType": "string", "name": "_fundSymbol", "type": "string" },
      { "internalType": "uint256", "name": "_performanceFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_managerFeeNumerator", "type": "uint256" },
      {
        "components": [
          { "internalType": "address", "name": "asset", "type": "address" },
          { "internalType": "bool", "name": "isDeposit", "type": "bool" }
        ],
        "internalType": "struct IHasSupportedAsset.Asset[]",
        "name": "_supportedAssets",
        "type": "tuple[]"
      }
    ],
    "name": "createFund",
    "outputs": [{ "internalType": "address", "name": "fund", "type": "address" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  // === View Functions ===
  {
    "inputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "name": "customCooldownWhitelist",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getDeployedFunds",
    "outputs": [{ "internalType": "address[]", "name": "", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_manager", "type": "address" }],
    "name": "getManagedPools",
    "outputs": [{ "internalType": "address[]", "name": "managedPools", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_user", "type": "address" }],
    "name": "getInvestedPools",
    "outputs": [{ "internalType": "address[]", "name": "investedPools", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "name": "isPool",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_asset", "type": "address" }],
    "name": "isValidAsset",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getExitCooldown",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getMaximumSupportedAssetCount",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getMaximumFee",
    "outputs": [
      { "internalType": "uint256", "name": "", "type": "uint256" },
      { "internalType": "uint256", "name": "", "type": "uint256" },
      { "internalType": "uint256", "name": "", "type": "uint256" },
      { "internalType": "uint256", "name": "", "type": "uint256" },
      { "internalType": "uint256", "name": "", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getDaoFee",
    "outputs": [
      { "internalType": "uint256", "name": "", "type": "uint256" },
      { "internalType": "uint256", "name": "", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_asset", "type": "address" }],
    "name": "getAssetPrice",
    "outputs": [{ "internalType": "uint256", "name": "price", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "paused",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "isPaused",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "poolStorageVersion",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "daoAddress",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "governanceAddress",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getAssetHandler",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "name": "deployedFunds",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

// Legacy: dHEDGE Arbitrum PoolFactory ABI - uses 10-param createFund with entrance/exit fees
// Note: Atlas factories use 8-param createFund, this is kept for reference/compatibility
export const poolFactoryArbitrumAbi = [
  {
    "inputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "name": "customCooldownWhitelist",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "bool", "name": "_privatePool", "type": "bool" },
      { "internalType": "address", "name": "_manager", "type": "address" },
      { "internalType": "string", "name": "_managerName", "type": "string" },
      { "internalType": "string", "name": "_fundName", "type": "string" },
      { "internalType": "string", "name": "_fundSymbol", "type": "string" },
      { "internalType": "uint256", "name": "_performanceFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_entranceFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_exitFeeNumerator", "type": "uint256" },
      { "internalType": "uint256", "name": "_managerFeeNumerator", "type": "uint256" },
      {
        "components": [
          { "internalType": "address", "name": "asset", "type": "address" },
          { "internalType": "bool", "name": "isDeposit", "type": "bool" }
        ],
        "internalType": "struct IHasSupportedAsset.Asset[]",
        "name": "_supportedAssets",
        "type": "tuple[]"
      }
    ],
    "name": "createFund",
    "outputs": [{ "internalType": "address", "name": "fund", "type": "address" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": false, "internalType": "address", "name": "fundAddress", "type": "address" },
      { "indexed": false, "internalType": "bool", "name": "isPoolPrivate", "type": "bool" },
      { "indexed": false, "internalType": "string", "name": "fundName", "type": "string" },
      { "indexed": false, "internalType": "string", "name": "fundSymbol", "type": "string" },
      { "indexed": false, "internalType": "address", "name": "manager", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "time", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "performanceFeeNumerator", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "entranceFeeNumerator", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "exitFeeNumerator", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "managerFeeNumerator", "type": "uint256" }
    ],
    "name": "FundCreated",
    "type": "event"
  }
] as const;

// GMX Exchange Router Contract Guard ABI (for checking pool whitelist)
export const gmxContractGuardAbi = [
  {
    "inputs": [{ "internalType": "address", "name": "poolLogic", "type": "address" }],
    "name": "dHedgePoolsWhitelist",
    "outputs": [
      {
        "components": [
          { "internalType": "address", "name": "poolLogic", "type": "address" },
          { "internalType": "address", "name": "withdrawalAsset", "type": "address" }
        ],
        "internalType": "struct GmxStructs.PoolSetting",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;
