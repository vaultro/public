/**
 * Separated Storage Manager
 *
 * Derives isolated keys for vault/config and keeps session state separate.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

import type { VaultData } from '@/lib/keyring/keyring-controller';
import { storage } from '@/lib/storage-wrapper';
import { createScopedLogger } from '@/lib/dev-logger';
import { selectAdaptiveArgon2Params, type Argon2Profile } from '@vaultro/crypto/argon2';
import { argon2 } from '@/lib/crypto/vaultro-crypto-adapters';

const logger = createScopedLogger('LIB', 'StorageSeparation');

/**
 * Helper to safely zero out Uint8Arrays
 */
function zeroize(arr: Uint8Array | null | undefined, label?: string): void {
  if (arr && arr.length > 0) {
    arr.fill(0);
    logger.info(`Zeroized sensitive buffer: ${label || 'unknown'}`);
  }
}

interface UserConfig {
  lockOnClose: boolean;
  autoLockMinutes?: 0 | 1 | 5 | 10 | 15;
  currency: string;
  language: string;
  theme: string;
  [key: string]: any;
}

interface UIState {
  theme: string;
  language: string;
  lastNetwork?: string;
}

interface StoredArgon2StorageParams {
  iterations: number;
  memorySize: number;
  parallelism: number;
  profile: Argon2Profile;
}

export class SeparatedStorageManager {
  private vaultKey: CryptoKey | null = null;
  private configKey: CryptoKey | null = null;
  private sessionData: Map<string, any> = new Map();

  /**
   * Initialize storage manager with password
   * Derives two separate encryption keys using HKDF
   */
  async initialize(password: string | Uint8Array): Promise<void> {
    logger.info('Initializing with HKDF key derivation');

    // Convert string to bytes if needed
    const passwordBytes = typeof password === 'string' ? new TextEncoder().encode(password) : password;

    // Derive master key from password
    const masterKey = await this.deriveKeyFromPassword(passwordBytes);

    // Use HKDF to derive vault and config keys
    this.vaultKey = await this.deriveSubkey(masterKey, 'vault');
    this.configKey = await this.deriveSubkey(masterKey, 'config');

    // Zero out ephemeral keys
    zeroize(masterKey, 'Master Key (HKDF Material)');
    if (typeof password === 'string') {
      // If we converted, zero out our local copy
      zeroize(passwordBytes, 'Password Buffer');
    }

    logger.success('Vault and config keys derived');
  }

  /**
   * Derive master key from password using Argon2id.
   * Strict mode: no legacy PBKDF2 fallback.
   */
  private async deriveKeyFromPassword(passwordData: Uint8Array): Promise<Uint8Array> {
    const password = new TextDecoder().decode(passwordData);
    let salt: Uint8Array;
    const stored = await storage.get(['vaultro_argon2_salt', 'vaultro_argon2_params']);
    const storedParams = stored.vaultro_argon2_params as StoredArgon2StorageParams | undefined;
    const adaptive = selectAdaptiveArgon2Params();
    const params: StoredArgon2StorageParams = storedParams || {
      iterations: adaptive.iterations,
      memorySize: adaptive.memorySize,
      parallelism: adaptive.parallelism,
      profile: adaptive.profile,
    };

    if (stored.vaultro_argon2_salt) {
      salt = new Uint8Array(stored.vaultro_argon2_salt);
    } else {
      salt = crypto.getRandomValues(new Uint8Array(32));
      await storage.set({
        vaultro_argon2_salt: Array.from(salt),
        vaultro_argon2_params: params,
      });
    }

    if (!stored.vaultro_argon2_params) {
      await storage.set({ vaultro_argon2_params: params });
    }

    return argon2.deriveKeyFromPassword({
      password,
      salt,
      iterations: params.iterations,
      memorySize: params.memorySize,
      parallelism: params.parallelism,
      hashLength: 32,
    });
  }

  /**
   * Derive subkey from master key using HKDF
   */
  private async deriveSubkey(masterKey: Uint8Array, info: string): Promise<CryptoKey> {
    // Import master key for HKDF
    const hkdfKey = await crypto.subtle.importKey('raw', masterKey as BufferSource, { name: 'HKDF' }, false, [
      'deriveKey',
    ]);

    const infoBytes = new TextEncoder().encode(info);

    // Derive AES-GCM key
    const key = await crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: new Uint8Array(32), // Can use same salt or different
        info: infoBytes,
      },
      hkdfKey,
      { name: 'AES-GCM', length: 256 },
      false, // Non-extractable
      ['encrypt', 'decrypt'],
    );

    return key;
  }

  /**
   * Encrypt data with AES-GCM
   */
  private async encryptData(data: any, key: CryptoKey): Promise<{ ciphertext: number[]; iv: number[] }> {
    const encoder = new TextEncoder();
    const plaintext = encoder.encode(JSON.stringify(data));

    // Generate random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));

    // Encrypt
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext as BufferSource);

    // Explicitly zero out the plaintext after encryption
    zeroize(plaintext, 'Plaintext (Post-Encryption)');

    return {
      ciphertext: Array.from(new Uint8Array(ciphertext)),
      iv: Array.from(iv),
    };
  }

  /**
   * Decrypt data with AES-GCM
   */
  private async decryptData(encrypted: { ciphertext: number[]; iv: number[] }, key: CryptoKey): Promise<any> {
    const iv = new Uint8Array(encrypted.iv);
    const ciphertext = new Uint8Array(encrypted.ciphertext);

    // Decrypt
    const plaintextBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext as BufferSource);

    const plaintextBytes = new Uint8Array(plaintextBuffer);
    const decoder = new TextDecoder();
    const json = decoder.decode(plaintextBytes);
    const result = JSON.parse(json);

    // Zero out the decrypted bytes
    zeroize(plaintextBytes, 'Plaintext (Post-Decryption)');

    return result;
  }

  /**
   * Store vault (private keys) with maximum security
   */
  async storeVault(data: VaultData): Promise<void> {
    if (!this.vaultKey) {
      throw new Error('Storage manager not initialized');
    }

    logger.info('Encrypting vault with dedicated key');
    const encrypted = await this.encryptData(data, this.vaultKey);
    await storage.set({ vaultro_vault: encrypted });
    logger.success('Vault stored securely');
  }

  /**
   * Load vault (private keys)
   */
  async loadVault(): Promise<VaultData | null> {
    if (!this.vaultKey) {
      throw new Error('Storage manager not initialized');
    }

    const stored = await storage.get(['vaultro_vault']);

    if (!stored.vaultro_vault) {
      return null;
    }

    logger.info('Decrypting vault');
    return this.decryptData(stored.vaultro_vault, this.vaultKey);
  }

  /**
   * Store config (settings) with separate key
   */
  async storeConfig(config: UserConfig): Promise<void> {
    if (!this.configKey) {
      throw new Error('Storage manager not initialized');
    }

    logger.info('Encrypting config with dedicated key');
    const encrypted = await this.encryptData(config, this.configKey);
    await storage.set({ vaultro_config: encrypted });
    logger.success('Config stored securely');
  }

  /**
   * Load config (settings)
   */
  async loadConfig(): Promise<UserConfig | null> {
    if (!this.configKey) {
      throw new Error('Storage manager not initialized');
    }

    const stored = await storage.get(['vaultro_config']);

    if (!stored.vaultro_config) {
      return null;
    }

    logger.info('Decrypting config');
    return this.decryptData(stored.vaultro_config, this.configKey);
  }

  /**
   * Store UI state (NO encryption - just plain storage)
   */
  async storeUIState(state: UIState): Promise<void> {
    // Plain localStorage for non-sensitive UI preferences
    localStorage.setItem('vaultro_ui_state', JSON.stringify(state));
    logger.success('UI state stored (plain)');
  }

  /**
   * Load UI state
   */
  loadUIState(): UIState | null {
    const stored = localStorage.getItem('vaultro_ui_state');
    if (!stored) return null;
    try {
      return JSON.parse(stored) as UIState;
    } catch (error) {
      // Corrupt UI state must never crash the popup boot sequence.
      logger.warn('Discarding corrupt UI state', error);
      localStorage.removeItem('vaultro_ui_state');
      return null;
    }
  }

  /**
   * Store session data (RAM ONLY - never persisted)
   */
  setSessionData(key: string, value: any): void {
    this.sessionData.set(key, value);
    logger.info('Session data set: ');
  }

  /**
   * Get session data
   */
  getSessionData(key: string): any {
    return this.sessionData.get(key);
  }

  /**
   * Clear session data
   */
  clearSessionData(): void {
    this.sessionData.clear();
    logger.info('Session data cleared');
  }

  /**
   * Clear all keys and data (on lock)
   */
  clear(): void {
    this.vaultKey = null;
    this.configKey = null;
    this.sessionData.clear();
    logger.info('All keys cleared from memory');
  }
}
