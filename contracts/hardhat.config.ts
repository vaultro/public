import { HardhatUserConfig } from 'hardhat/config';

const standard = {
  optimizer: { enabled: true, runs: 1_000_000 },
  viaIR: true,
  evmVersion: 'cancun' as const,
  outputSelection: {
    '*': {
      '*': ['abi', 'evm.bytecode', 'evm.deployedBytecode', 'evm.methodIdentifiers', 'metadata', 'storageLayout'],
      '': ['ast'],
    },
  },
};

const jackpot = { ...standard, optimizer: { enabled: true, runs: 23_399 } };

const config: HardhatUserConfig = {
  solidity: {
    compilers: [{ version: '0.8.39', settings: standard }],
    overrides: {
      'upgradeable/VaultroJackpot.sol': { version: '0.8.39', settings: jackpot },
      'test/VaultroJackpotV2Mock.sol': { version: '0.8.39', settings: jackpot },
      'test/MockJackpotClaimSeed.sol': { version: '0.8.39', settings: jackpot },
    },
  },
  paths: { sources: '.', tests: './test', cache: './cache', artifacts: './artifacts' },
};

export default config;
