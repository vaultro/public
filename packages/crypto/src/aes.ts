/**
 * AES-256-GCM encryption/decryption using WebCrypto API
 * Zero-trust, sandboxed implementation
 */

/** Canonical AES-GCM envelope sizes: 96-bit IV, 128-bit authentication tag. */
export const AES_GCM_IV_BYTES = 12;
export const AES_GCM_TAG_BYTES = 16;

/** WebCrypto returns `ciphertext || tag`; this splits the two parts. */
export function splitAesGcmCiphertext(encrypted: Uint8Array): {
  ciphertext: Uint8Array;
  authTag: Uint8Array;
} {
  return {
    ciphertext: encrypted.slice(0, -AES_GCM_TAG_BYTES),
    authTag: encrypted.slice(-AES_GCM_TAG_BYTES),
  };
}

/** Rebuilds the exact byte sequence expected by WebCrypto for decryption. */
export function joinAesGcmCiphertext(ciphertext: Uint8Array, authTag: Uint8Array): Uint8Array<ArrayBuffer> {
  const combined = new Uint8Array(ciphertext.length + authTag.length);
  combined.set(ciphertext);
  combined.set(authTag, ciphertext.length);
  return combined;
}

/**
 * Encrypt data using AES-256-GCM
 */
export async function encrypt(
  data: Uint8Array,
  key: Uint8Array,
): Promise<{
  ciphertext: Uint8Array;
  iv: Uint8Array;
  authTag: Uint8Array;
}> {
  if (key.length !== 32) {
    throw new Error('Key must be 32 bytes for AES-256');
  }

  // Generate random IV (96 bits recommended for GCM)
  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));

  // Import key
  const cryptoKey = await crypto.subtle.importKey('raw', key as any, { name: 'AES-GCM' }, false, ['encrypt']);

  // Encrypt
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      tagLength: 128, // 128-bit authentication tag
    },
    cryptoKey,
    data as any,
  );

  const encryptedArray = new Uint8Array(encrypted);

  // GCM produces ciphertext || authTag; the canonical splitter removes the tag.
  const { ciphertext, authTag } = splitAesGcmCiphertext(encryptedArray);

  return {
    ciphertext,
    iv,
    authTag,
  };
}

/**
 * Decrypt data using AES-256-GCM
 */
export async function decrypt(
  ciphertext: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array,
  authTag: Uint8Array,
): Promise<Uint8Array> {
  if (key.length !== 32) {
    throw new Error('Key must be 32 bytes for AES-256');
  }

  if (iv.length !== AES_GCM_IV_BYTES) {
    throw new Error('IV must be 12 bytes for GCM');
  }

  if (authTag.length !== AES_GCM_TAG_BYTES) {
    throw new Error('Auth tag must be 16 bytes');
  }

  // Import key
  const cryptoKey = await crypto.subtle.importKey('raw', key as any, { name: 'AES-GCM' }, false, ['decrypt']);

  // Combine ciphertext and auth tag using the canonical envelope builder.
  const combined = joinAesGcmCiphertext(ciphertext, authTag);

  try {
    // Decrypt
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as any,
        tagLength: 128,
      },
      cryptoKey,
      combined as any,
    );

    return new Uint8Array(decrypted);
  } catch (error) {
    throw new Error('Decryption failed - invalid key or corrupted data');
  }
}

/**
 * Encrypt a string (UTF-8)
 */
export async function encryptString(
  text: string,
  key: Uint8Array,
): Promise<{
  ciphertext: Uint8Array;
  iv: Uint8Array;
  authTag: Uint8Array;
}> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  return encrypt(data, key);
}

/**
 * Decrypt to a string (UTF-8)
 */
export async function decryptString(
  ciphertext: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array,
  authTag: Uint8Array,
): Promise<string> {
  const decrypted = await decrypt(ciphertext, key, iv, authTag);
  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Encrypt JSON data
 */
export async function encryptJSON<T>(
  data: T,
  key: Uint8Array,
): Promise<{
  ciphertext: Uint8Array;
  iv: Uint8Array;
  authTag: Uint8Array;
}> {
  const json = JSON.stringify(data);
  return encryptString(json, key);
}

/**
 * Decrypt JSON data
 */
export async function decryptJSON<T>(
  ciphertext: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array,
  authTag: Uint8Array,
): Promise<T> {
  const json = await decryptString(ciphertext, key, iv, authTag);
  return JSON.parse(json);
}
