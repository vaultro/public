/**
 * Wrapped Vault Manager
 *
 * Singleton manager for KEK/DEK multi-layer encryption
 * Provides high-level API for vault wrapping/unwrapping
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

import { wrappedVaultCrypto } from '@/lib/crypto/vaultro-crypto-adapters';
import type { VaultData } from '@/lib/keyring/keyring-controller';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'WrappedVaultManager');

export class WrappedVaultManager {
  private crypto = wrappedVaultCrypto;

  /**
   * Wrap vault data with KEK/DEK encryption
   * DEK never exists as raw bytes in JavaScript
   *
   * @param password - User password
   * @param vaultData - Vault data to encrypt
   * @returns JSON string with wrapped vault
   */
  async wrapVault(password: string, vaultData: VaultData): Promise<string> {
    logger.info('Wrapping vault with KEK/DEK');

    const wrapped = await this.crypto.createWrappedVault(password, vaultData);

    const vaultJson = JSON.stringify({
      version: 2, // Version 2 = wrapped vault format
      ...wrapped,
    });

    logger.success('Vault wrapped successfully');
    return vaultJson;
  }

  /**
   * Unwrap vault data
   * DEK is unwrapped as non-extractable CryptoKey
   *
   * @param password - User password
   * @param wrappedJson - JSON string with wrapped vault
   * @returns Decrypted vault data
   */
  async unwrapVault(password: string, wrappedJson: string): Promise<VaultData> {
    logger.info('Unwrapping vault');

    const wrapped = JSON.parse(wrappedJson);

    if (wrapped.version !== 2) {
      throw new Error(`Unsupported vault version: ${wrapped.version}`);
    }

    const vaultData = await this.crypto.unlockWrappedVault(password, wrapped);

    logger.success('Vault unwrapped successfully');
    return vaultData;
  }
}

// Export singleton instance
export const wrappedVaultManager = new WrappedVaultManager();
