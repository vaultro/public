/**
 * Derivações HD puras (sem PBKDF2) compartilhadas entre a thread principal e o worker.
 *
 * Mantém um único lugar para os caminhos BIP44 e para o cálculo de endereço,
 * evitando divergência entre a implementação local e a do worker.
 */

import { HDKey } from '@scure/bip32';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex } from '@noble/hashes/utils.js';

/** BIP44 derivation paths for supported chains */
export const DERIVATION_PATHS = {
  ethereum: "m/44'/60'/0'/0",
  bsc: "m/44'/60'/0'/0", // BSC uses same as Ethereum
  polygon: "m/44'/60'/0'/0", // Polygon uses same as Ethereum
  arbitrum: "m/44'/60'/0'/0", // Arbitrum uses same as Ethereum
  optimism: "m/44'/60'/0'/0", // Optimism uses same as Ethereum
} as const;

export type SupportedChain = keyof typeof DERIVATION_PATHS;

export interface HDWalletAccount {
  address: string;
  privateKey: string;
  publicKey: string;
  path: string;
  index: number;
}

/**
 * Get Ethereum address from public key
 */
export function getAddressFromPublicKey(publicKey: Uint8Array): string {
  // Remove first byte (0x04) for uncompressed public key
  const pubKeyNoPrefix = publicKey.slice(1);

  // Keccak256 hash
  const hash = keccak_256(pubKeyNoPrefix);

  // Take last 20 bytes
  const address = hash.slice(-20);

  return '0x' + bytesToHex(address);
}

/**
 * Deriva uma conta a partir de um seed já calculado (BIP39 PBKDF2).
 */
export function deriveAccountFromSeed(seed: Uint8Array, chain: SupportedChain, index: number): HDWalletAccount {
  const basePath = DERIVATION_PATHS[chain];
  if (!basePath || !Number.isSafeInteger(index) || index < 0) {
    throw new Error('Invalid derivation parameters');
  }

  const path = `${basePath}/${index}`;
  const hdKey = HDKey.fromMasterSeed(seed);
  const derived = hdKey.derive(path);

  if (!derived.privateKey || !derived.publicKey) {
    throw new Error('Failed to derive account');
  }

  const address = getAddressFromPublicKey(derived.publicKey);

  return {
    address,
    privateKey: '0x' + bytesToHex(derived.privateKey),
    publicKey: '0x' + bytesToHex(derived.publicKey),
    path,
    index,
  };
}

/**
 * Deriva várias contas reaproveitando o mesmo seed (uma única execução de PBKDF2).
 */
export function deriveAccountsFromSeed(
  seed: Uint8Array,
  chain: SupportedChain,
  count: number,
  startIndex: number,
): HDWalletAccount[] {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(startIndex) || startIndex < 0) {
    throw new Error('Invalid derivation parameters');
  }

  // O HDKey mestre é compartilhado por todas as contas: derivar o seed é a etapa cara.
  const basePath = DERIVATION_PATHS[chain];
  if (!basePath) {
    throw new Error('Invalid derivation parameters');
  }

  const hdKey = HDKey.fromMasterSeed(seed);
  const accounts: HDWalletAccount[] = [];

  for (let i = 0; i < count; i += 1) {
    const index = startIndex + i;
    const path = `${basePath}/${index}`;
    const derived = hdKey.derive(path);

    if (!derived.privateKey || !derived.publicKey) {
      throw new Error('Failed to derive account');
    }

    accounts.push({
      address: getAddressFromPublicKey(derived.publicKey),
      privateKey: '0x' + bytesToHex(derived.privateKey),
      publicKey: '0x' + bytesToHex(derived.publicKey),
      path,
      index,
    });
  }

  return accounts;
}

/**
 * Deriva apenas a chave privada (hex sem prefixo) de um seed já calculado.
 */
export function derivePrivateKeyFromSeed(seed: Uint8Array, path: string): string {
  const hdKey = HDKey.fromMasterSeed(seed);
  const derived = hdKey.derive(path);

  if (!derived.privateKey) {
    throw new Error('Failed to derive private key');
  }

  return bytesToHex(derived.privateKey);
}
