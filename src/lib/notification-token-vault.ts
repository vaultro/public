import { idbStorage } from '@/lib/indexeddb-storage';
import { storage } from '@/lib/storage-wrapper';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'NotificationTokenVault');

/**
 * At-rest protection for the notification bearer token.
 *
 * The token is encrypted with AES-GCM using a non-extractable CryptoKey kept
 * in IndexedDB. The ciphertext envelope lives in regular storage, but the key
 * material never exists as bytes in JavaScript and cannot be exported. This
 * does not protect against code executing in the page origin (XSS can call the
 * decrypt API), but it removes the long-lived bearer token from plain
 * localStorage and keeps it out of dumps/backups of key-value storage.
 */

const KEY_IDB_KEY = 'vaultro_notification_auth_key_v2';
const ENVELOPE_STORAGE_KEY = 'vaultro_notification_auth_token_v2';
const LEGACY_TOKEN_STORAGE_KEY = 'vaultro_notification_auth_token';

type TokenEnvelope = {
  version: 2;
  iv: string;
  ciphertext: string;
};

let keyPromise: Promise<CryptoKey | null> | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    const output = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      output[i] = binary.charCodeAt(i);
    }
    return output;
  } catch {
    return null;
  }
}

function toBufferSource(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function isCryptoKey(value: unknown): value is CryptoKey {
  if (typeof CryptoKey !== 'undefined') return value instanceof CryptoKey;
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    'algorithm' in value &&
    'usages' in value
  );
}

async function getOrCreateKey(): Promise<CryptoKey | null> {
  if (keyPromise) return keyPromise;

  keyPromise = (async () => {
    try {
      const stored = await idbStorage.getItem(KEY_IDB_KEY);
      if (isCryptoKey(stored) && stored.type === 'secret') {
        return stored;
      }

      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);
      await idbStorage.setItem(KEY_IDB_KEY, key);
      return key;
    } catch (error) {
      logger.warn('Notification token vault unavailable; token will not be persisted', error);
      return null;
    }
  })();

  return keyPromise;
}

async function readEnvelope(): Promise<TokenEnvelope | null> {
  try {
    const raw = await storage.get(ENVELOPE_STORAGE_KEY);
    if (!raw) return null;

    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (
      parsed &&
      parsed.version === 2 &&
      typeof parsed.iv === 'string' &&
      typeof parsed.ciphertext === 'string'
    ) {
      return parsed as TokenEnvelope;
    }
  } catch {
    // Corrupted envelope: fall through and treat as missing.
  }

  return null;
}

export async function saveNotificationAuthToken(token: string): Promise<void> {
  const normalized = String(token || '').trim();
  if (!normalized) {
    await clearNotificationAuthToken();
    return;
  }

  const key = await getOrCreateKey();
  if (!key) return;

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toBufferSource(iv) },
    key,
    toBufferSource(new TextEncoder().encode(normalized)),
  );

  const envelope: TokenEnvelope = {
    version: 2,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  };

  await storage.set({ [ENVELOPE_STORAGE_KEY]: JSON.stringify(envelope) });
  // Never leave the legacy plaintext token behind.
  await storage.remove(LEGACY_TOKEN_STORAGE_KEY);
}

export async function loadNotificationAuthToken(): Promise<string | null> {
  const envelope = await readEnvelope();
  if (envelope) {
    const key = await getOrCreateKey();
    if (!key) return null;

    const iv = base64ToBytes(envelope.iv);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    if (!iv || !ciphertext) return null;

    try {
      const plaintext = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: toBufferSource(iv) },
        key,
        toBufferSource(ciphertext),
      );
      return new TextDecoder().decode(plaintext).trim() || null;
    } catch {
      logger.warn('Failed to decrypt notification token; requesting re-enrollment');
      await clearNotificationAuthToken();
      return null;
    }
  }

  // One-time migration from the legacy plaintext storage key.
  try {
    const legacy = await storage.get(LEGACY_TOKEN_STORAGE_KEY);
    if (typeof legacy === 'string' && legacy.trim()) {
      const token = legacy.trim();
      await saveNotificationAuthToken(token);
      return token;
    }
  } catch {
    // Ignore storage errors.
  }

  return null;
}

export async function clearNotificationAuthToken(): Promise<void> {
  try {
    await storage.remove(ENVELOPE_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }

  try {
    await storage.remove(LEGACY_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
