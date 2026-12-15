/**
 * Simple Keyring
 *
 * Manages imported private-key accounts and isolated signing material.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

import { privateKeyToAccount } from 'viem/accounts';
import { Buffer } from 'buffer';
import { isolatedKeyManager } from '@/lib/key-isolation';
import type { WalletAccount } from '@vaultro/domain/types';
import { createScopedLogger } from '@/lib/dev-logger';
import { privateKeySchema } from '@/lib/validation/form-inputs';

const logger = createScopedLogger('LIB', 'SimpleKeyring');

/**
 * Helper to safely zero out Uint8Arrays
 */
function zeroize(arr: Uint8Array | null | undefined, label?: string): void {
  if (arr && arr.length > 0) {
    arr.fill(0);
    logger.info(`Zeroized sensitive buffer: ${label || 'unknown'}`);
  }
}

export interface SimpleKeyringOptions {
  privateKeys?: string[];
}

export interface SimpleKeyringState {
  accounts: WalletAccount[];
  privateKeys: string[];
}

export class SimpleKeyring {
  private accounts: WalletAccount[] = [];
  private privateKeys: Map<string, Uint8Array> = new Map();

  constructor(opts: SimpleKeyringOptions = {}) {
    if (opts.privateKeys) {
      opts.privateKeys.forEach((pk, index) => {
        this.addAccount(pk, index);
      });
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

  /**
   * Add an account via private key
   */
  addAccount(privateKey: string, index?: number): WalletAccount {
    const validated = privateKeySchema.safeParse(privateKey);
    if (!validated.success) {
      throw new Error('Invalid private key format');
    }

    const formattedKey = validated.data as `0x${string}`;
    const cleanKey = formattedKey.slice(2);

    // Store private key as raw bytes (Uint8Array)
    // We convert the hex string to bytes
    const privateKeyBytes = new Uint8Array(Buffer.from(cleanKey, 'hex'));

    // Create viem account
    const viemAccount = privateKeyToAccount(formattedKey);
    const address = viemAccount.address.toLowerCase();

    // Check duplicates
    const exists = this.accounts.some((acc) => acc.address.toLowerCase() === address);
    if (exists) {
      throw new Error('WalletAccount already exists in this keyring');
    }

    const accountIndex = index !== undefined ? index : this.accounts.length;

    const account: WalletAccount = {
      address: viemAccount.address,
      name: `Imported ${accountIndex + 1}`,
      balance: '0',
      type: 'imported-pk',
    };

    this.accounts.push(account);
    this.privateKeys.set(address, privateKeyBytes);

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
      zeroize(keyBytes, `Imported Key (${normalizedAddress.slice(0, 6)}...)`);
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
      zeroize(keyBytes, `Imported Key (${address.slice(0, 6)}...)`);
    });
    this.privateKeys.clear();

  }

  /**
   * Sign a transaction
   */
  async signTransaction(address: string, tx: any): Promise<string> {
    await this.ensureIsolatedKey(address);
    return await isolatedKeyManager.signTransaction(address, tx);
  }

  /**
   * Sign a message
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
  serialize(): SimpleKeyringState {
    const privateKeys: string[] = [];

    this.accounts.forEach((account) => {
      const privateKey = this.exportAccount(account.address);
      if (privateKey) {
        privateKeys.push(privateKey);
      }
    });

    return {
      accounts: this.accounts,
      privateKeys,
    };
  }

  /**
   * Deserializa o keyring do storage
   */
  static deserialize(state: SimpleKeyringState): SimpleKeyring {
    return new SimpleKeyring({
      privateKeys: state.privateKeys,
    });
  }

  /**
   * Retorna o tipo do keyring
   */
  get type(): string {
    return 'Simple Key Pair';
  }
}
