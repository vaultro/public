/**
 * @vaultro/quantum-security — versioned post-quantum primitives.
 *
 * Scope: request/access authentication and key encapsulation helpers. This
 * module does NOT change Ethereum transaction signing (ECDSA/secp256k1) — that
 * depends on the chain, not on the wallet.
 *
 * Implementations come from `@noble/post-quantum` (NIST FIPS 204/203). Never
 * reimplement lattice or hash-based cryptography by hand.
 */
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';

/** Single supported device-auth version. Keep the field for future agility. */
export const PQ_DEVICE_SIGNATURE_VERSION = 'device-pq-v1';

export const ML_DSA_65_PUBLIC_KEY_BYTES = ml_dsa65.lengths.publicKey!;
export const ML_DSA_65_SECRET_KEY_BYTES = ml_dsa65.lengths.secretKey!;
export const ML_DSA_65_SIGNATURE_BYTES = ml_dsa65.lengths.signature!;
export const ML_KEM_768_CIPHERTEXT_BYTES = ml_kem768.lengths.cipherText!;
/** ML-KEM shared secrets are always 32 bytes (FIPS 203). */
export const ML_KEM_768_SHARED_SECRET_BYTES = 32;

export type MlDsa65KeyPair = { secretKey: Uint8Array; publicKey: Uint8Array };
export type MlKem768KeyPair = { secretKey: Uint8Array; publicKey: Uint8Array };

/** Deterministic when a seed is supplied (used by interoperability tests). */
export function generateMlDsa65KeyPair(seed?: Uint8Array): MlDsa65KeyPair {
  return ml_dsa65.keygen(seed);
}

export function signMlDsa65(message: Uint8Array, secretKey: Uint8Array): Uint8Array {
  return ml_dsa65.sign(message, secretKey);
}

export function verifyMlDsa65(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean {
  try {
    if (
      signature.length !== ML_DSA_65_SIGNATURE_BYTES ||
      publicKey.length !== ML_DSA_65_PUBLIC_KEY_BYTES
    ) {
      return false;
    }
    return ml_dsa65.verify(signature, message, publicKey);
  } catch {
    return false;
  }
}

/** ML-KEM-768 (FIPS 203) — used by the v2 guardian recovery envelope. */
export function generateMlKem768KeyPair(): MlKem768KeyPair {
  return ml_kem768.keygen();
}

export function encapsulateMlKem768(publicKey: Uint8Array): { sharedSecret: Uint8Array; cipherText: Uint8Array } {
  return ml_kem768.encapsulate(publicKey);
}

export function decapsulateMlKem768(cipherText: Uint8Array, secretKey: Uint8Array): Uint8Array {
  return ml_kem768.decapsulate(cipherText, secretKey);
}
