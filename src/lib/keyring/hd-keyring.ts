/**
 * HD Keyring
 *
 * Manages mnemonic-derived accounts and isolated signing material.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

import { HDKey } from '@scure/bip32';
import { hdwallet } from '@/lib/crypto/vaultro-crypto-adapters';
import { getBip39SeedSync } from '@/lib/crypto/bip39-seed-cache';
import { Buffer } from 'buffer';
import { privateKeyToAccount } from 'viem/accounts';
import { isolatedKeyManager } from '@/lib/key-isolation';
import type { WalletAccount } from '@vaultro/domain/types';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'HDKeyring');

/**
 * Helper to safely zero out Uint8Arrays
 */
function zeroize(arr: Uint8Array | null | undefined, label?: string): void {
  if (arr && arr.length > 0) {
    arr.fill(0);
    logger.info(`Zeroized sensitive buffer: ${label || 'unknown'}`);
  }
}

export interface HDKeyringOptions {
  mnemonic: string;
  numberOfAccounts?: number;
}

export interface HDKeyringState {
  mnemonic: string;
  accounts: WalletAccount[];
}

export class HDKeyring {
  private mnemonicBytes: Uint8Array | null;
  private accounts: WalletAccount[] = [];
  private privateKeys: Map<string, Uint8Array> = new Map();
  private hdKey: HDKey | null;

  // BIP44 path for Ethereum: m/44'/60'/0'/0/{index}
  private readonly basePath = "m/44'/60'/0'/0";

  /**
   * Construtor síncrono para uso interno com um seed já derivado. Use
   * `HDKeyring.create` para executar o PBKDF2 no worker de cripto.
   */
  constructor(opts: HDKeyringOptions, seed?: Uint8Array) {
    // Use a TextEncoder to store mnemonic as bytes
    this.mnemonicBytes = new TextEncoder().encode(opts.mnemonic);

    // Seed já derivado (worker) ou recuperado do cache compartilhado.
    const seedCopy = new Uint8Array(seed ?? getBip39SeedSync(opts.mnemonic));
    this.hdKey = HDKey.fromMasterSeed(seedCopy);

    // Zero out the seed after use (cópia local; o cache permanece intacto)
    zeroize(seedCopy, 'HD Seed');

    // Create initial accounts
    const numberOfWalletAccounts = opts.numberOfAccounts || 1;
    for (let i = 0; i < numberOfWalletAccounts; i++) {
      this.addAccount(i);
    }
  }

  private async ensureIsolatedKey(address: string): Promise<void> {
    const normalizedAddress = address.toLowerCase();
    if (isolatedKeyManager.hasKey(normalizedAddress)) return;

    const keyBytes = this.privateKeys.get(normalizedAddress);
    if (!keyBytes) {
      throw new Error('WalletAccount not found in this keyring');
    }

    const privateKeyHex = `0x${Buffer.from(keyBytes).toString('hex')}`;
    await isolatedKeyManager.importSecp256k1Key(normalizedAddress, privateKeyHex);

    if (!isolatedKeyManager.hasKey(normalizedAddress)) {
      throw new Error('Failed to isolate key material for signing');
    }
  }

  get mnemonic(): string {
    if (!this.mnemonicBytes) return '';
    return new TextDecoder().decode(this.mnemonicBytes);
  }

  /**
   * Add a new derived account
   */
  addAccount(index?: number): WalletAccount {
    if (!this.hdKey) {
      throw new Error('Keyring is locked or unitialized');
    }

    const accountIndex = index !== undefined ? index : this.accounts.length;
    const path = `${this.basePath}/${accountIndex}`;

    // Derive child key
    const childKey = this.hdKey.derive(path);
    if (!childKey.privateKey) {
      throw new Error('Failed to derive private key');
    }

    // Store private key as raw bytes (Uint8Array)
    // We make a copy to ensure we own the buffer and can zero it later
    const privateKeyBytes = new Uint8Array(childKey.privateKey);

    // Convert to hex string for viem account creation
    const privateKeyHex = `0x${Buffer.from(privateKeyBytes).toString('hex')}` as `0x${string}`;

    // Create viem account from private key (EVM)
    const viemAccount = privateKeyToAccount(privateKeyHex);

    const account: WalletAccount = {
      address: viemAccount.address,
      name: `WalletAccount ${accountIndex + 1}`,
      balance: '0',
      type: 'hd',
      path,
      index: accountIndex,
    };

    this.accounts.push(account);
    this.privateKeys.set(viemAccount.address.toLowerCase(), privateKeyBytes);

    // Note: we don't zeroize childKey.privateKey here as it might be used by HDKey internally
    // but we've captured the bytes we need.

    return account;
  }

  /**
   * Remove an account
   */
  removeAccount(address: string): void {
    const normalizedAddress = address.toLowerCase();

    this.accounts = this.accounts.filter((acc) => acc.address.toLowerCase() !== normalizedAddress);

    // Explicitly zero out the key before removing from map
    const keyBytes = this.privateKeys.get(normalizedAddress);
    if (keyBytes) {
      zeroize(keyBytes);
      this.privateKeys.delete(normalizedAddress);
    }
  }

  /**
   * Return all accounts
   */
  getAccounts(): WalletAccount[] {
    return [...this.accounts];
  }

  /**
   * Export an account private key
   */
  exportAccount(address: string): string {
    const keyBytes = this.privateKeys.get(address.toLowerCase());

    if (!keyBytes) {
      throw new Error('WalletAccount not found in this keyring');
    }

    // Return as hex string with 0x prefix
    return `0x${Buffer.from(keyBytes).toString('hex')}`;
  }

  /**
   * Zeroize sensitive data in memory (best effort)
   *
   * SECURITY ENHANCEMENT:
   * We now use Uint8Arrays for sensitive data which can be explicitly zeroed out.
   * This bypasses the immutability of JS strings and provides better protection
   * against memory dumping.
   */
  zeroizeMemory(): void {
    // Zero out private keys
    this.privateKeys.forEach((keyBytes, address) => {
      zeroize(keyBytes, `Private Key (${address.slice(0, 6)}...)`);
    });
    this.privateKeys.clear();

    // Zero out mnemonic bytes
    if (this.mnemonicBytes) {
      zeroize(this.mnemonicBytes, 'Mnemonic');
      this.mnemonicBytes = null;
    }

    // Try to clear HDKey (opaque object, best effort)
    this.hdKey = null;

    // Seeds BIP39 em cache não devem sobreviver ao lock.
    hdwallet.clearMnemonicSeedCache();
  }

  /**
   * Sign a transaction
   * SECURITY: Uses isolated key manager when available (memory-safe)
   */
  async signTransaction(address: string, tx: any): Promise<string> {
    await this.ensureIsolatedKey(address);
    return await isolatedKeyManager.signTransaction(address, tx);
  }

  /**
   * Sign a message
   * SECURITY: Uses isolated key manager when available (memory-safe)
   */
  async signMessage(address: string, message: string | Uint8Array): Promise<string> {
    await this.ensureIsolatedKey(address);
    return await isolatedKeyManager.signMessage(address, message);
  }

  /**
   * Assina typed data (EIP-712)
   */
  async signTypedData(address: string, domain: any, types: any, value: any, primaryType: string): Promise<string> {
    await this.ensureIsolatedKey(address);
    return await isolatedKeyManager.signTypedData(address, domain, types, value, primaryType);
  }

  /**
   * Serializa o keyring para storage
   */
  serialize(): HDKeyringState {
    return {
      mnemonic: this.mnemonic,
      accounts: this.accounts,
    };
  }

  /**
   * Cria o keyring derivando o seed no worker de cripto (quando disponível).
   */
  static async create(opts: HDKeyringOptions): Promise<HDKeyring> {
    const seed = await hdwallet.deriveSeedAsync(opts.mnemonic);
    return new HDKeyring(opts, seed);
  }

  /**
   * Deserializa o keyring do storage
   */
  static deserialize(state: HDKeyringState): HDKeyring {
    return new HDKeyring({
      mnemonic: state.mnemonic,
      numberOfAccounts: state.accounts.length,
    });
  }

  /** Versão assíncrona de `deserialize`, com PBKDF2 fora da thread principal. */
  static async deserializeAsync(state: HDKeyringState): Promise<HDKeyring> {
    return HDKeyring.create({
      mnemonic: state.mnemonic,
      numberOfAccounts: state.accounts.length,
    });
  }

  /**
   * Retorna o tipo do keyring
   */
  get type(): string {
    return 'HD Key Tree';
  }
}
