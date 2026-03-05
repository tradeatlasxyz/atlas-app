import dotenv from "dotenv";
import "@nomicfoundation/hardhat-foundry";
import "@openzeppelin/hardhat-upgrades";
import "@nomiclabs/hardhat-waffle";
import "@nomicfoundation/hardhat-verify";
import "@nomiclabs/hardhat-ethers";
import "hardhat-gas-reporter";
import "hardhat-abi-exporter";
import "solidity-coverage";
import "@typechain/hardhat";
import "hardhat-contract-sizer";

import "./deployment/upgrade/upgrade";
import "./deployment/checks/checkConfig";
import "./deployment/compileOne";
import "./deployment/polygon/dynamicBonds";
import "./deployment/polygon/privateTokenSwap";

dotenv.config();
dotenv.config({ path: ".env.local" });

/**
 * @type import('hardhat/config').HardhatUserConfig
 */
export default {
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  gasReporter: {
    enabled: true,
    currency: "ETH",
    showTimeSpent: true,
  },
  networks: {
    hardhat: {
      // Allow tracing reverted transactions when explicitly enabled for debugging.
      throwOnTransactionFailures:
        process.env.HARDHAT_ALLOW_REVERT === "1" || process.env.HARDHAT_ALLOW_REVERT === "true" ? false : true,
      // Always fork Arbitrum for our tests
      chainId: 42161,
      forking: {
        url: process.env.ARBITRUM_RPC || process.env.ARBITRUM_URL || "https://arb1.arbitrum.io/rpc",
      },
      chains: {
        42161: {
          hardforkHistory: {
            // Arbitrum uses ArbOS which doesn't follow Ethereum hardfork schedule exactly
            berlin: 0,
            london: 0,
            arrowGlacier: 0,
            grayGlacier: 0,
            merge: 0,
            shanghai: 0,
            cancun: 0,
          },
        },
      },
    },
    localhost: {
      chainId: 42161,
      url: "http://127.0.0.1:8546",
      timeout: 0,
    },
    ethereum: {
      chainId: 1,
      url: process.env.ETHEREUM_URL || "https://eth-mainnet.g.alchemy.com/v2/",
      accounts: process.env.ETHEREUM_PRIVATE_KEY ? [process.env.ETHEREUM_PRIVATE_KEY] : [],
    },
    ovm: {
      chainId: 10,
      url: process.env.OPTIMISM_URL || "https://opt-mainnet.g.alchemy.com/v2/",
      accounts: process.env.OVM_PRIVATE_KEY ? [process.env.OVM_PRIVATE_KEY] : [],
    },
    polygon: {
      chainId: 137,
      url: process.env.POLYGON_URL || "https://polygon-mainnet.g.alchemy.com/v2/",
      accounts: process.env.POLYGON_PRIVATE_KEY ? [process.env.POLYGON_PRIVATE_KEY] : [],
      gasPrice: 400e9,
      timeout: 600000,
    },
    arbitrum: {
      chainId: 42161,
      url:
        process.env.ARBITRUM_URL || process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL || "https://arb-mainnet.g.alchemy.com/v2/",
      accounts:
        process.env.ARBITRUM_PRIVATE_KEY || process.env.PRIVATE_KEY
          ? [process.env.ARBITRUM_PRIVATE_KEY || process.env.PRIVATE_KEY]
          : [],
    },
    base: {
      chainId: 8453,
      url: process.env.BASE_URL || process.env.BASE_RPC_URL || "https://base-mainnet.g.alchemy.com/v2/",
      accounts: process.env.BASE_PRIVATE_KEY ? [process.env.BASE_PRIVATE_KEY] : [],
    },
  },
  solidity: {
    compilers: [
      {
        version: "0.7.6",
        settings: {
          outputSelection: {
            "*": {
              "*": ["storageLayout"],
            },
          },
          optimizer: {
            enabled: true,
            runs: 20,
          },
        },
      },
      {
        version: "0.8.10",
        settings: {
          outputSelection: {
            "*": {
              "*": ["storageLayout"],
            },
          },
          optimizer: {
            enabled: true,
            runs: 20,
          },
        },
      },
      {
        version: "0.8.20",
        settings: {
          outputSelection: {
            "*": {
              "*": ["storageLayout"],
            },
          },
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
      {
        version: "0.8.28",
        settings: {
          outputSelection: {
            "*": {
              "*": ["storageLayout"],
            },
          },
          optimizer: {
            enabled: true,
            runs: 20,
          },
        },
      },
    ],
    overrides: {
      "@uniswap/v3-periphery/contracts/libraries/PoolAddress.sol": {
        version: "0.7.6",
      },
      "contracts/bridge/VaultWithdrawAndBridge.sol": {
        version: "0.8.20",
        settings: {
          outputSelection: {
            "*": {
              "*": ["storageLayout"],
            },
          },
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
      "contracts/test/MockAcrossSpokePoolV3.sol": {
        version: "0.8.20",
        settings: {
          outputSelection: {
            "*": {
              "*": ["storageLayout"],
            },
          },
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
    },
  },
  mocha: {
    timeout: 0,
    retries: 0,
  },
  abiExporter: {
    path: "./abi",
    clear: true,
    flat: true,
    only: [
      "PoolFactory",
      "PoolLogic",
      "PoolManagerLogic",
      "AssetHandler",
      "DynamicBonds",
      "DhedgeStakingV2",
      "DhedgeEasySwapper",
      "RewardDistribution",
      "Governance",
      "contracts/swappers/poolTokenSwapper/PoolTokenSwapper",
      "contracts/swappers/easySwapperV2/EasySwapperV2",
      "PoolLimitOrderManager",
    ],
    except: ["contracts/interfaces", "contracts/test", "contracts/v2.4.1", "contracts/stakingv2/interfaces"],
    spacing: 2,
  },
  etherscan: {
    // Using Etherscan V2 API - single key works across all chains
    // https://docs.etherscan.io/v2-migration
    apiKey: process.env.BASESCAN_API_KEY || process.env.ETHERSCAN_API_KEY || "",
    customChains: [
      {
        network: "base",
        chainId: 8453,
        urls: {
          apiURL: "https://api.basescan.org/api",
          browserURL: "https://basescan.org",
        },
      },
    ],
  },
  sourcify: {
    enabled: true,
  },
  typechain: {
    outDir: "./types",
    target: "ethers-v5",
  },
};

// Hack console to just print bigNumbers as normal numbers not as an object
const log = console.log.bind(console);
console.log = (...args) => {
  args = args.map((arg) => {
    if (arg && arg._isBigNumber) {
      return arg.toString();
    }
    return arg;
  });
  log(...args);
};
