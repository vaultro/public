import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';
import '@nomicfoundation/hardhat-verify';
import 'hardhat-deploy';
import * as dotenv from 'dotenv';

dotenv.config();

const PRIVATE_KEY = process.env.PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY || '';
const ETHERSCAN_V2_API_KEY =
  process.env.ETHERSCAN_API_KEY ||
  process.env.BSCSCAN_API_KEY ||
  process.env.POLYGONSCAN_API_KEY ||
  process.env.BASESCAN_API_KEY ||
  process.env.ARBISCAN_API_KEY ||
  process.env.SNOWTRACE_API_KEY ||
  process.env.OPTIMISTIC_ETHERSCAN_API_KEY ||
  '';
const CONTRACT_TREE = 'contracts';
const SOURCES_PATH = './contracts';
const TESTS_PATH = process.env.HARDHAT_TESTS || './test';
const CACHE_PATH = './cache-semlibs';
const ARTIFACTS_PATH = './artifacts-semlibs';

// `storageLayout` is required by test/VaultroStorageLayout.test.ts. Keep the
// default Hardhat outputs so artifacts, typechain and verification keep working.
const OUTPUT_SELECTION = {
  '*': {
    '*': [
      'abi',
      'evm.bytecode',
      'evm.deployedBytecode',
      'evm.methodIdentifiers',
      'metadata',
      'storageLayout',
    ],
    '': ['ast'],
  },
};

const STANDARD_SETTINGS = {
  optimizer: {
    enabled: true,
    runs: 1000000,
  },
  viaIR: true,
  // OpenZeppelin 5.6.x uses mcopy in utils/Bytes.sol (Cancun+).
  evmVersion: 'cancun' as const,
  outputSelection: OUTPUT_SELECTION,
};

// Measured ceiling for solc 0.8.39 + viaIR: 23,399 runs -> 23,393 bytes.
// 23,400 jumps to 24,797 bytes and breaks EIP-170.
const JACKPOT_SETTINGS = {
  ...STANDARD_SETTINGS,
  optimizer: {
    enabled: true,
    runs: 23399,
  },
};

const config: HardhatUserConfig = {
  solidity: {
    compilers: [
      {
        version: '0.8.39',
        settings: STANDARD_SETTINGS,
      },
    ],
    overrides: {
      [`${CONTRACT_TREE}/upgradeable/VaultroJackpot.sol`]: {
        version: '0.8.39',
        settings: JACKPOT_SETTINGS,
      },
      // The Jackpot mock shares the exact settings of its parent so both live in
      // the same compilation job. No second job can overwrite the production
      // Jackpot artifact with a different optimizer setting (EIP-170 risk).
      [`${CONTRACT_TREE}/test/VaultroJackpotV2Mock.sol`]: {
        version: '0.8.39',
        settings: JACKPOT_SETTINGS,
      },
      // Claim-seed fixture inherits VaultroJackpot, so it must share the exact size-optimized
      // job to keep the production Jackpot artifact under the EIP-170 limit.
      [`${CONTRACT_TREE}/test/MockJackpotClaimSeed.sol`]: {
        version: '0.8.39',
        settings: JACKPOT_SETTINGS,
      },
      // Fee/Recovery mocks use the standard settings so they join the default job
      // instead of emitting duplicate Fee/Recovery artifacts with runs=1.
      [`${CONTRACT_TREE}/test/VaultroUpgradeMocks.sol`]: {
        version: '0.8.39',
        settings: STANDARD_SETTINGS,
      },
    },
  },
  networks: {
    hardhat: {},
    mainnet: {
      url: process.env.ETHEREUM_RPC_URL || 'https://ethereum-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 1,
    },
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 11155111,
    },
    optimisticEthereum: {
      url: process.env.OPTIMISM_RPC_URL || 'https://optimism-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 10,
    },
    bsc: {
      url: process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org/',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 56,
    },
    bnbSmartChain: {
      url: process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org/',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 56,
    },
    polygon: {
      url: process.env.POLYGON_RPC_URL || 'https://polygon-bor-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 137,
    },
    base: {
      url: process.env.BASE_RPC_URL || 'https://base-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 8453,
    },
    arbitrumOne: {
      url: process.env.ARBITRUM_RPC_URL || 'https://arbitrum-one-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 42161,
    },
    avalanche: {
      url: process.env.AVALANCHE_RPC_URL || 'https://avalanche-c-chain-rpc.publicnode.com',
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 43114,
    },
  },
  paths: {
    sources: SOURCES_PATH,
    tests: TESTS_PATH,
    cache: CACHE_PATH,
    artifacts: ARTIFACTS_PATH,
  },
  namedAccounts: {
    deployer: {
      default: 0,
    },
  },
  etherscan: {
    apiKey: ETHERSCAN_V2_API_KEY,
  },
};

export default config;
