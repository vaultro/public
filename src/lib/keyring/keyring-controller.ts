/**
 * Keyring Controller
 *
 * Orchestrates vault lifecycle, keyrings, and isolated key import.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

import { HDKeyring, type HDKeyringState } from './hd-keyring';
import { SimpleKeyring, type SimpleKeyringState } from './simple-keyring';
import type { WalletAccount } from '@vaultro/domain/types';
import { isolatedKeyManager } from '@/lib/key-isolation';
import { hdwallet } from '@/lib/crypto/vaultro-crypto-adapters';
import { SeparatedStorageManager } from '@/lib/storage-separation';
import { wrappedVaultManager } from '@/lib/wrapped-vault-manager';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'KeyringController');

/**
 * Helper to safely zero out Uint8Arrays
 */
function zeroize(arr: Uint8Array | null | undefined): void {
  if (arr && arr.length > 0) {
    arr.fill(0);
  }
}

export interface KeyringControllerState {
  vault: string; // Encrypted vault
}

export interface VaultData {
  hdKeyring?: HDKeyringState;
  simpleKeyring?: SimpleKeyringState;
}

export class KeyringController {
  private hdKeyring?: HDKeyring;
  private simpleKeyring?: SimpleKeyring;
  private passwordBytes: Uint8Array | null = null;
  private storageManager = new SeparatedStorageManager();

  constructor() {
    this.simpleKeyring = new SimpleKeyring();
  }

  /**
   * Cria uma nova wallet com mnemonic
   */
  async createNewVault(password: string, mnemonic?: string | null): Promise<void> {
    // Store password as bytes
    this.passwordBytes = new TextEncoder().encode(password);

    // SECURITY: initialize separated storage manager with HKDF-derived keys.
    await this.storageManager.initialize(this.passwordBytes);

    this.hdKeyring = mnemonic ? await HDKeyring.create({ mnemonic, numberOfAccounts: 1 }) : undefined;
    this.simpleKeyring = new SimpleKeyring();

    // Note: Vault will be serialized with wrapped encryption via serializeVault()
  }

  /**
   * Update vault password without resetting keyrings.
   * Keeps HD and imported accounts intact.
   */
  async updatePassword(newPassword: string): Promise<void> {
    if (!this.isUnlocked()) {
      throw new Error('KeyringController must be unlocked to update password');
    }

    // Store new password as bytes
    const newPasswordBytes = new TextEncoder().encode(newPassword);

    // SECURITY: re-initialize separated storage manager with the new password.
    await this.storageManager.initialize(newPasswordBytes);

    // Update local password reference
    this.passwordBytes = newPasswordBytes;

    logger.success('Password updated, keyrings preserved');
  }

  /**
   * Restaura vault do storage usando wrapped vault (KEK/DEK)
   */
  async restoreVault(password: string, encryptedVaultJson: string): Promise<void> {
    let vaultData: VaultData | null = null;

    try {
      // Keep a local copy of password as bytes
      const passwordBytes = new TextEncoder().encode(password);
      this.passwordBytes = passwordBytes;

      // SECURITY: initialize separated storage manager with password.
      await this.storageManager.initialize(passwordBytes);

      // Try loading from separated storage first
      vaultData = await this.storageManager.loadVault();

      if (!vaultData) {
        // Load from wrapped vault format
        vaultData = await wrappedVaultManager.unwrapVault(password, encryptedVaultJson);
        logger.success('Loaded vault from wrapped format');
      } else {
        logger.success('Loaded vault from separated storage');
      }

      // Ensure vault was loaded
      if (!vaultData) {
        throw new Error('Failed to load vault data');
      }
    } catch (error) {
      logger.error('Failed to decrypt vault payload', error);
      throw new Error('Failed to decrypt vault. Wrong password?');
    }

    try {
      if (vaultData.hdKeyring) {
        this.hdKeyring = await HDKeyring.deserializeAsync(vaultData.hdKeyring);
      }

      if (vaultData.simpleKeyring) {
        this.simpleKeyring = SimpleKeyring.deserialize(vaultData.simpleKeyring);
      } else {
        this.simpleKeyring = new SimpleKeyring();
      }

      // SECURITY: mirror keys into isolated memory for extra memory-dump resistance.
      // The reconstructed keyrings stay available to the controller.
      await this.importKeysToIsolatedManager();
    } catch (error) {
      logger.error('Failed to rebuild keyring state after decryption', error);
      throw error instanceof Error ? error : new Error('Failed to restore vault state');
    }
  }

  /**
   * Import all private keys into isolated key manager
   * Called after vault unlock for additional memory protection
   */
  private async importKeysToIsolatedManager(): Promise<void> {
    try {
      // Import HD keyring keys
      if (this.hdKeyring) {
        const accounts = this.hdKeyring.getAccounts();
        for (const account of accounts) {
          try {
            const privateKey = this.hdKeyring.exportAccount(account.address);
            await isolatedKeyManager.importSecp256k1Key(account.address, privateKey);
          } catch (error) {
            logger.warn(`Failed to import HD key for ${account.address}`, error);
          }
        }
      }

      // Import simple keyring keys
      if (this.simpleKeyring) {
        const accounts = this.simpleKeyring.getAccounts();
        for (const account of accounts) {
          try {
            const privateKey = this.simpleKeyring.exportAccount(account.address);
            await isolatedKeyManager.importSecp256k1Key(account.address, privateKey);
          } catch (error) {
            logger.warn(`Failed to import imported key for ${account.address}`, error);
          }
        }
      }

      logger.success('Keys copied to isolated memory');
    } catch (error) {
      // Don't fail unlock if isolation fails
      logger.warn('Failed to import keys to isolated manager', error);
    }
  }

  private async importAccountToIsolatedManager(address: string): Promise<void> {
    const privateKey = this.exportAccount(address);
    await isolatedKeyManager.importSecp256k1Key(address, privateKey);
  }

  /**
   * Serializa e encrypta o vault com wrapped vault (KEK/DEK)
   * DEK never exists as raw bytes in JavaScript memory
   */
  async serializeVault(): Promise<string> {
    if (!this.passwordBytes) {
      throw new Error('Password not set');
    }

    const vaultData: VaultData = {
      hdKeyring: this.hdKeyring?.serialize(),
      simpleKeyring: this.simpleKeyring?.serialize(),
    };

    // Convert password bytes back to string temporarily for wrappedVaultManager
    // (Wait, we could update wrappedVaultManager as well, but let's stick to current interface for now)
    const passwordStr = new TextDecoder().decode(this.passwordBytes);

    // SECURITY: use wrapped vault with KEK/DEK hierarchy.
    // The DEK is wrapped and never persists in JS memory as raw bytes.
    const wrappedVault = await wrappedVaultManager.wrapVault(passwordStr, vaultData);

    logger.success('Vault serialized with wrapped encryption');
    return wrappedVault;
  }

  /** Whether this vault was created from a mnemonic and can derive HD accounts. */
  canDeriveAccounts(): boolean {
    return Boolean(this.hdKeyring);
  }

  /**
   * Add a new HD account
   */
  async addHDAccount(): Promise<WalletAccount> {
    if (!this.hdKeyring) {
      throw new Error('HD Keyring not initialized');
    }

    const account = this.hdKeyring.addAccount();
    await this.importAccountToIsolatedManager(account.address);
    return account;
  }

  /**
   * Import an account via private key
   */
  async importAccount(privateKey: string): Promise<WalletAccount> {
    if (!this.simpleKeyring) {
      this.simpleKeyring = new SimpleKeyring();
    }

    const account = this.simpleKeyring.addAccount(privateKey);
    await this.importAccountToIsolatedManager(account.address);
    return account;
  }

  /**
   * Remove an account
   */
  removeAccount(address: string): void {
    const normalizedAddress = address.toLowerCase();

    // Try HD keyring first
    if (this.hdKeyring) {
      const hdWalletAccounts = this.hdKeyring.getAccounts();
      const isInHD = hdWalletAccounts.some((acc) => acc.address.toLowerCase() === normalizedAddress);

      if (isInHD) {
        // Do not allow removing the primary HD account
        if (hdWalletAccounts.length === 1 && hdWalletAccounts[0].index === 0) {
          throw new Error('Cannot remove the primary account');
        }
        this.hdKeyring.removeAccount(address);
         isolatedKeyManager.removeKey(normalizedAddress);
        return;
      }
    }

    // Then try Simple keyring
    if (this.simpleKeyring) {
      this.simpleKeyring.removeAccount(address);
       isolatedKeyManager.removeKey(normalizedAddress);
    }
  }

  /**
   * Return all accounts from every keyring
   */
  getAccounts(): WalletAccount[] {
    const accounts: WalletAccount[] = [];

    if (this.hdKeyring) {
      accounts.push(...this.hdKeyring.getAccounts());
    }

    if (this.simpleKeyring) {
      accounts.push(...this.simpleKeyring.getAccounts());
    }

    return accounts;
  }

  /**
   * Export an account private key
   */
  exportAccount(address: string): string {
    const normalizedAddress = address.toLowerCase();

    // Try HD keyring first
    if (this.hdKeyring) {
      const hdWalletAccounts = this.hdKeyring.getAccounts();
      const isInHD = hdWalletAccounts.some((acc) => acc.address.toLowerCase() === normalizedAddress);

      if (isInHD) {
        return this.hdKeyring.exportAccount(address);
      }
    }

    // Then try Simple keyring
    if (this.simpleKeyring) {
      return this.simpleKeyring.exportAccount(address);
    }

    throw new Error('Account not found in any keyring');
  }

  /**
   * Sign a transaction
   */
  async signTransaction(address: string, tx: any): Promise<string> {
    const normalizedAddress = address.toLowerCase();

    // Try HD keyring first
    if (this.hdKeyring) {
      const hdAccounts = this.hdKeyring.getAccounts();
      const isInHD = hdAccounts.some((acc) => acc.address.toLowerCase() === normalizedAddress);

      if (isInHD) {
        return await this.hdKeyring.signTransaction(address, tx);
      }
    }

    // Then try Simple keyring
    if (this.simpleKeyring) {
      return await this.simpleKeyring.signTransaction(address, tx);
    }

    throw new Error('Account not found in any keyring');
  }

  /**
   * Sign a message
   */
  async signMessage(address: string, message: string | Uint8Array): Promise<string> {
    const normalizedAddress = address.toLowerCase();

    // Try HD keyring first
    if (this.hdKeyring) {
      const hdAccounts = this.hdKeyring.getAccounts();
      const isInHD = hdAccounts.some((acc) => acc.address.toLowerCase() === normalizedAddress);

      if (isInHD) {
        return await this.hdKeyring.signMessage(address, message);
      }
    }

    // Then try Simple keyring
    if (this.simpleKeyring) {
      return await this.simpleKeyring.signMessage(address, message);
    }

    throw new Error('Account not found in any keyring');
  }

  /**
   * Sign typed data (EIP-712)
   */
  async signTypedData(address: string, domain: any, types: any, value: any, primaryType: string): Promise<string> {
    const normalizedAddress = address.toLowerCase();

    // Tenta assinar com HD keyring
    if (this.hdKeyring) {
      const hdAccounts = this.hdKeyring.getAccounts();
      const isInHD = hdAccounts.some((acc) => acc.address.toLowerCase() === normalizedAddress);

      if (isInHD) {
        return await this.hdKeyring.signTypedData(address, domain, types, value, primaryType);
      }
    }

    // Then try Simple keyring
    if (this.simpleKeyring) {
      return await this.simpleKeyring.signTypedData(address, domain, types, value, primaryType);
    }

    throw new Error('Account not found in any keyring');
  }

  /**
   * Check whether the controller is unlocked and ready.
   */
  isUnlocked(): boolean {
    return !!this.passwordBytes && (!!this.hdKeyring || !!this.simpleKeyring);
  }

  /**
   * Lock the vault and clear sensitive memory
   *
   * Clears sensitive data from memory before locking.
   * Calls zeroizeMemory() on all keyrings to overwrite private keys.
   */
  lock(): void {
    // Zeroize HD Keyring memory
    if (this.hdKeyring) {
      this.hdKeyring.zeroizeMemory();
    }

    // Zeroize Simple Keyring memory
    if (this.simpleKeyring) {
      this.simpleKeyring.zeroizeMemory();
    }

    // Seeds BIP39 em cache (inclusive em carteiras sem keyring HD) não sobrevivem ao lock.
    hdwallet.clearMnemonicSeedCache();

    // Clear password bytes from memory
    if (this.passwordBytes) {
      zeroize(this.passwordBytes);
      this.passwordBytes = null;
    }

    // SECURITY: Clear isolated key manager CryptoKey references.
    isolatedKeyManager.clear();
    logger.info('Isolated keys cleared from memory');

    // SECURITY: Clear separated storage manager encryption keys.
    this.storageManager.clear();

    // Clear keyring references
    this.hdKeyring = undefined;
    this.simpleKeyring = undefined;
  }

  /**
   * Verify the current vault password without mutating keyring state.
   * Used to re-authenticate sensitive exports such as the mnemonic.
   */
  verifyPassword(password: string): boolean {
    if (!this.passwordBytes || !password) return false;

    const candidate = new TextEncoder().encode(password);
    let diff = this.passwordBytes.length ^ candidate.length;
    const maxLength = Math.max(this.passwordBytes.length, candidate.length);

    for (let i = 0; i < maxLength; i += 1) {
      diff |= (this.passwordBytes[i] ?? 0) ^ (candidate[i] ?? 0);
    }

    zeroize(candidate);
    return diff === 0;
  }

  /**
   * Export mnemonic (HD keyring only)
   */
  exportMnemonic(): string {
    if (!this.hdKeyring) {
      throw new Error('HD Keyring not initialized');
    }

    return this.hdKeyring.mnemonic;
  }
}
