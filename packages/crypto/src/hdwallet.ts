/** HD wallet BIP39/BIP44. O cache de seed é injetado; o pacote não conhece o app. */
import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import {
  deriveAccountFromSeed,
  deriveAccountsFromSeed,
  derivePrivateKeyFromSeed,
  getAddressFromPublicKey,
} from './hd-derivation';
import type { HDWalletAccount, SupportedChain } from './hd-derivation';
import type { Bip39SeedCache } from './ports';

export type { HDWalletAccount, SupportedChain } from './hd-derivation';
export type { Bip39SeedCache } from './ports';

export function generateMnemonicPhrase(strength: 128 | 160 | 192 | 224 | 256 = 128): string {
  return generateMnemonic(wordlist, strength);
}

export function isValidMnemonic(mnemonic: string): boolean {
  return validateMnemonic(mnemonic, wordlist);
}

export function getAddressFromPrivateKey(privateKey: string): string {
  const pkHex = privateKey.startsWith('0x') ? privateKey.slice(2) : privateKey;
  if (pkHex.length !== 64) throw new Error('Invalid private key length');
  return getAddressFromPublicKey(secp256k1.getPublicKey(hexToBytes(pkHex), false));
}

export function isValidAddress(address: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

export function toChecksumAddress(address: string): string {
  const normalized = address.startsWith('0x') ? address : '0x' + address;
  const addressHash = bytesToHex(keccak_256(new TextEncoder().encode(normalized.slice(2).toLowerCase())));
  let checksumAddress = '0x';
  for (let i = 0; i < 40; i += 1) {
    const char = normalized[i + 2];
    checksumAddress += parseInt(addressHash[i], 16) >= 8 ? char.toUpperCase() : char.toLowerCase();
  }
  return checksumAddress;
}

export interface HDWalletFacade {
  derivePrivateKeyFromMnemonic(mnemonic: string, path: string): string;
  deriveAccount(mnemonic: string, chain?: SupportedChain, index?: number): HDWalletAccount;
  deriveAccounts(mnemonic: string, chain?: SupportedChain, count?: number, startIndex?: number): HDWalletAccount[];
  deriveSeedAsync(mnemonic: string): Promise<Uint8Array>;
  derivePrivateKeyFromMnemonicAsync(mnemonic: string, path: string): Promise<string>;
  deriveAccountAsync(mnemonic: string, chain?: SupportedChain, index?: number): Promise<HDWalletAccount>;
  deriveAccountsAsync(
    mnemonic: string,
    chain?: SupportedChain,
    count?: number,
    startIndex?: number,
  ): Promise<HDWalletAccount[]>;
  clearMnemonicSeedCache(): void;
}

export function createHDWallet(cache: Bip39SeedCache): HDWalletFacade {
  function assertValid(mnemonic: string): void {
    if (!isValidMnemonic(mnemonic)) throw new Error('Invalid mnemonic phrase');
  }

  return {
    derivePrivateKeyFromMnemonic(mnemonic, path) {
      assertValid(mnemonic);
      return derivePrivateKeyFromSeed(cache.getSeed(mnemonic), path);
    },
    deriveAccount(mnemonic, chain = 'ethereum', index = 0) {
      assertValid(mnemonic);
      return deriveAccountFromSeed(cache.getSeed(mnemonic), chain, index);
    },
    deriveAccounts(mnemonic, chain = 'ethereum', count = 1, startIndex = 0) {
      assertValid(mnemonic);
      return deriveAccountsFromSeed(cache.getSeed(mnemonic), chain, count, startIndex);
    },
    async deriveSeedAsync(mnemonic) {
      assertValid(mnemonic);
      return cache.getSeedAsync(mnemonic);
    },
    async derivePrivateKeyFromMnemonicAsync(mnemonic, path) {
      assertValid(mnemonic);
      return derivePrivateKeyFromSeed(await cache.getSeedAsync(mnemonic), path);
    },
    async deriveAccountAsync(mnemonic, chain = 'ethereum', index = 0) {
      const accounts = await this.deriveAccountsAsync(mnemonic, chain, 1, index);
      return accounts[0];
    },
    async deriveAccountsAsync(mnemonic, chain = 'ethereum', count = 1, startIndex = 0) {
      assertValid(mnemonic);
      const { accounts } = await cache.getAccountsAsync(mnemonic, chain, count, startIndex);
      return accounts;
    },
    clearMnemonicSeedCache() {
      cache.clear();
    },
  };
}
