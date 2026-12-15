/**
 * Isolated Key Manager
 *
 * BEST-EFFORT in-memory isolation for secp256k1 keys.
 *
 * WebCrypto does not support secp256k1, so Ethereum signing cannot happen
 * entirely inside the browser crypto subsystem. This manager keeps keys
 * encrypted at rest with a non-extractable AES-GCM session key and reconstructs
 * the key only for the duration of a signature, zeroizing the buffer afterwards.
 *
 * This reduces exposure in heap dumps and DevTools, but it is NOT a hardware
 * keystore/HSM boundary: decrypted key bytes briefly exist in JavaScript memory
 * while viem computes the signature. Do not describe it as stronger than that.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 2.0.0
 */

import { bytesToHex, hexToBytes } from 'viem';
import { privateKeyToAccount, type PrivateKeyAccount } from 'viem/accounts';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'KeyIsolation');

type StoredSecp256k1Key = {
  type: 'secp256k1';
  encryptionKey: CryptoKey;
  encryptedKey: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
};

function isStoredSecp256k1Key(value: unknown): value is StoredSecp256k1Key {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as StoredSecp256k1Key;
  if (candidate.type !== 'secp256k1' || !candidate.encryptionKey) return false;
  if (typeof CryptoKey !== 'undefined') {
    return candidate.encryptionKey instanceof CryptoKey;
  }
  return true;
}

function normalizePrivateKey(privateKeyHex: string): Uint8Array<ArrayBuffer> {
  const cleanHex = privateKeyHex.startsWith('0x') ? privateKeyHex.slice(2) : privateKeyHex;
  if (!/^[0-9a-fA-F]{64}$/.test(cleanHex)) {
    throw new Error('[KeyIsolation] Invalid secp256k1 private key');
  }

  const decoded = hexToBytes(`0x${cleanHex}`);
  const bytes = new Uint8Array(decoded.length);
  bytes.set(decoded);
  decoded.fill(0);
  return bytes;
}

export class IsolatedKeyManager {
  // Maps address -> encrypted key envelope (never a plaintext key).
  private cryptoKeys: Map<string, StoredSecp256k1Key> = new Map();

  /**
   * Import a raw secp256k1 key, encrypting it with a non-extractable
   * session-only AES-GCM key.
   */
  async importSecp256k1Key(address: string, privateKeyHex: string): Promise<void> {
    logger.info(`Importing isolated secp256k1 key for ${address.slice(0, 6)}...`);

    const privateKeyBytes = normalizePrivateKey(privateKeyHex);

    try {
      const encryptionKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);

      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encryptedKey = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        privateKeyBytes,
      );

      this.cryptoKeys.set(address.toLowerCase(), {
        type: 'secp256k1',
        encryptionKey,
        encryptedKey: new Uint8Array(encryptedKey),
        iv,
      });

      logger.success('secp256k1 key encrypted in memory');
    } finally {
      privateKeyBytes.fill(0);
    }
  }

  private getStoredKey(address: string): StoredSecp256k1Key {
    const keyData = this.cryptoKeys.get(address.toLowerCase());
    if (!isStoredSecp256k1Key(keyData)) {
      throw new Error(`[KeyIsolation] No secp256k1 key found for address ${address}`);
    }
    return keyData;
  }

  /**
   * Decrypts the key for the duration of a single signing operation and always
   * zeroizes the plaintext buffer, even when signing throws.
   */
  private async withPrivateKey<T>(
    address: string,
    operation: (account: PrivateKeyAccount) => Promise<T>,
  ): Promise<T> {
    const keyData = this.getStoredKey(address);
    let decryptedKey: Uint8Array | null = null;

    try {
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: keyData.iv },
        keyData.encryptionKey,
        keyData.encryptedKey,
      );

      decryptedKey = new Uint8Array(decrypted);
      const account = privateKeyToAccount(bytesToHex(decryptedKey));
      return await operation(account);
    } finally {
      if (decryptedKey) {
        decryptedKey.fill(0);
      }
    }
  }

  async signTransaction(address: string, tx: any): Promise<string> {
    const signature = await this.withPrivateKey(address, (account) => account.signTransaction(tx));
    logger.success('Transaction signed with isolated key');
    return signature;
  }

  async signMessage(address: string, message: string | Uint8Array): Promise<string> {
    const signature = await this.withPrivateKey(address, (account) =>
      account.signMessage({ message: typeof message === 'string' ? message : { raw: message } }),
    );
    logger.success('Message signed with isolated key');
    return signature;
  }

  async signTypedData(address: string, domain: any, types: any, value: any, primaryType: string): Promise<string> {
    if (!primaryType || !Object.prototype.hasOwnProperty.call(types || {}, primaryType) || primaryType === 'EIP712Domain') {
      throw new Error('invalid_typed_data_primary_type');
    }

    const signature = await this.withPrivateKey(address, (account) =>
      account.signTypedData({
        domain,
        types,
        primaryType,
        message: value,
      }),
    );
    logger.success('Typed data signed with isolated key');
    return signature;
  }

  async signAuthorization(address: string, authorization: any): Promise<any> {
    const signature = await this.withPrivateKey(address, (account) => account.signAuthorization(authorization));
    logger.success('EIP-7702 authorization signed with isolated key');
    return signature;
  }

  hasKey(address: string): boolean {
    return this.cryptoKeys.has(address.toLowerCase());
  }

  getAddresses(): string[] {
    return Array.from(this.cryptoKeys.keys());
  }

  removeKey(address: string): void {
    const key = this.cryptoKeys.get(address.toLowerCase());
    if (key) {
      key.encryptedKey.fill(0);
      key.iv.fill(0);
    }
    this.cryptoKeys.delete(address.toLowerCase());
    logger.info('Key removed');
  }

  clear(): void {
    for (const key of this.cryptoKeys.values()) {
      key.encryptedKey.fill(0);
      key.iv.fill(0);
    }
    this.cryptoKeys.clear();
    logger.info('All keys cleared from memory');
  }

  getStats(): { totalKeys: number; addresses: string[] } {
    return {
      totalKeys: this.cryptoKeys.size,
      addresses: this.getAddresses().map((addr) => `${addr.slice(0, 6)}...${addr.slice(-4)}`),
    };
  }
}

// Singleton instance
export const isolatedKeyManager = new IsolatedKeyManager();
