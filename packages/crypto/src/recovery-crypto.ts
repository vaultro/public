/**
 * Recovery Crypto Helpers
 *
 * Guardian-share recovery envelope.
 *
 * A random 32-byte data key encrypts the account private key with AES-256-GCM.
 * The data key is Shamir-split into N guardian shares (T required to rebuild).
 * Guardians custody ordinary JSON kit files. The relayer never sees the data
 * key, the shares, or the plaintext private key.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 2.0.0
 */

import { bytesToHex, hexToBytes, keccak256, type Hex } from 'viem';
import { AES_GCM_IV_BYTES } from './aes';
import { combine, split } from 'shamir-secret-sharing';
import { strToU8, zipSync } from 'fflate';
import {
  encapsulateMlKem768,
  decapsulateMlKem768,
  ML_KEM_768_CIPHERTEXT_BYTES,
  ML_KEM_768_SHARED_SECRET_BYTES,
} from '@vaultro/quantum-security';

const SHARE_MAGIC = new TextEncoder().encode('VTRSHRD2');
const SHARE_VERSION = 2;
const KEM_SUITE = 'ml-kem-768';
const IV_BYTES = AES_GCM_IV_BYTES;
const DATA_KEY_BYTES = 32;
const MIN_SHARE_BYTES = 32;
const MAX_KIT_BYTES = 64 * 1024;

export interface GuardianKit {
  format: 'VTRSHRD2-KIT';
  version: 2;
  type: 'vaultro-guardian-share';
  kemSuite: typeof KEM_SUITE;
  account: string;
  chainId: string;
  guardian: string;
  shareIndex: number;
  threshold: number;
  totalShares: number;
  /** ML-KEM-768 ciphertext of the guardian's encapsulated share. */
  kemCiphertext: Hex;
  /** AES-256-GCM ciphertext of the Shamir share under the ML-KEM shared secret. */
  protectedShare: Hex;
  protectedShareIv: Hex;
  sealedSeedHash: Hex;
  createdAt: string;
}

export interface RecoveryShareBundle {
  sealedSeed: Hex;
  kits: GuardianKit[];
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function asBufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

function recoveryAad(account: string): Uint8Array {
  return new TextEncoder().encode(`VTRSHRD2|${account.toLowerCase()}`);
}

export function normalizeRecoveryChainId(chainId: string | number | bigint): string {
  try {
    return BigInt(chainId).toString();
  } catch {
    return String(chainId).trim().toLowerCase();
  }
}

export function isShareRecoveryEnvelope(sealedData: string): boolean {
  if (typeof sealedData !== 'string' || !sealedData.startsWith('0x')) return false;

  try {
    const raw = hexToBytes(sealedData as Hex);
    if (raw.length <= SHARE_MAGIC.length + 1 + IV_BYTES + 16) return false;
    for (let i = 0; i < SHARE_MAGIC.length; i += 1) {
      if (raw[i] !== SHARE_MAGIC[i]) return false;
    }
    return raw[SHARE_MAGIC.length] === SHARE_VERSION;
  } catch {
    return false;
  }
}

/**
 * Encrypts the account private key with a fresh random data key.
 * The caller must Shamir-split and then zero `dataKey`.
 */
export async function encryptRecoverySeedForSharing(
  seed: string,
  account: string,
): Promise<{ sealedSeed: Hex; dataKey: Uint8Array }> {
  const dataKey = crypto.getRandomValues(new Uint8Array(DATA_KEY_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));

  const key = await crypto.subtle.importKey(
    'raw',
    asBufferSource(dataKey),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );

  let ciphertext: Uint8Array;
  try {
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: asBufferSource(iv),
        additionalData: asBufferSource(recoveryAad(account)),
      },
      key,
      asBufferSource(new TextEncoder().encode(seed)),
    );
    ciphertext = new Uint8Array(encrypted);
  } catch (error) {
    dataKey.fill(0);
    throw error;
  }

  const envelope = concatBytes(SHARE_MAGIC, Uint8Array.of(SHARE_VERSION), iv, ciphertext);
  return { sealedSeed: bytesToHex(envelope), dataKey };
}

export async function decryptRecoverySeedWithDataKey(
  sealedSeed: Hex,
  dataKey: Uint8Array,
  account: string,
): Promise<string> {
  if (!isShareRecoveryEnvelope(sealedSeed)) {
    throw new Error('Unsupported recovery envelope');
  }
  if (dataKey.length !== DATA_KEY_BYTES) {
    throw new Error('Invalid recovery data key');
  }

  const raw = hexToBytes(sealedSeed);
  let offset = SHARE_MAGIC.length;
  const version = raw[offset++];
  if (version !== SHARE_VERSION) throw new Error('Unsupported recovery envelope version');

  const iv = raw.slice(offset, offset + IV_BYTES);
  offset += IV_BYTES;
  const ciphertext = raw.slice(offset);

  const key = await crypto.subtle.importKey(
    'raw',
    asBufferSource(dataKey),
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  try {
    const plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: asBufferSource(iv),
        additionalData: asBufferSource(recoveryAad(account)),
      },
      key,
      asBufferSource(ciphertext),
    );
    return new TextDecoder().decode(plaintext);
  } catch (error) {
    throw new Error('Invalid guardian shares for this recovery vault', { cause: error });
  }
}

export async function splitRecoveryDataKey(
  dataKey: Uint8Array,
  totalShares: number,
  threshold: number,
): Promise<Uint8Array[]> {
  if (dataKey.length !== DATA_KEY_BYTES) throw new Error('Invalid recovery data key length');
  if (!Number.isInteger(totalShares) || totalShares < 1 || totalShares > 10) {
    throw new Error('Invalid guardian count');
  }
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > totalShares) {
    throw new Error('Invalid guardian threshold');
  }

  return split(dataKey, totalShares, threshold);
}

function guardianShareAad(params: {
  account: string;
  chainId: string;
  guardian: string;
  shareIndex: number;
  sealedSeedHash: Hex;
}): Uint8Array {
  return new TextEncoder().encode(
    [
      'VTRSHRD2-SHARE',
      params.account.toLowerCase(),
      params.chainId,
      params.guardian.toLowerCase(),
      String(params.shareIndex),
      params.sealedSeedHash.toLowerCase(),
    ].join('|'),
  );
}

export async function buildGuardianKits(params: {
  shares: Uint8Array[];
  guardians: string[];
  guardianPublicKeys: Record<string, Hex>;
  threshold: number;
  chainId: string;
  account: string;
  sealedSeedHash: Hex;
}): Promise<GuardianKit[]> {
  const { shares, guardians, guardianPublicKeys, threshold, chainId, account, sealedSeedHash } = params;
  if (shares.length !== guardians.length) {
    throw new Error('Guardian share count does not match guardian list');
  }
  if (threshold < 1 || threshold > guardians.length) {
    throw new Error('Invalid guardian threshold');
  }

  const kitChainId = normalizeRecoveryChainId(chainId);
  const kitAccount = account.toLowerCase();
  const kitHash = sealedSeedHash.toLowerCase() as Hex;

  const kits: GuardianKit[] = [];
  for (let index = 0; index < guardians.length; index += 1) {
    const guardian = guardians[index].trim().toLowerCase();
    const publicKeyHex = guardianPublicKeys[guardian];
    if (!publicKeyHex) throw new Error(`Missing ML-KEM public key for guardian ${guardian}`);

    const { cipherText, sharedSecret } = encapsulateMlKem768(hexToBytes(publicKeyHex));
    if (cipherText.length !== ML_KEM_768_CIPHERTEXT_BYTES || sharedSecret.length !== ML_KEM_768_SHARED_SECRET_BYTES) {
      sharedSecret.fill(0);
      throw new Error('Invalid ML-KEM-768 encapsulation');
    }

    const key = await crypto.subtle.importKey('raw', asBufferSource(sharedSecret), { name: 'AES-GCM' }, false, [
      'encrypt',
    ]);
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    try {
      const encrypted = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: asBufferSource(iv),
          additionalData: asBufferSource(
            guardianShareAad({
              account: kitAccount,
              chainId: kitChainId,
              guardian,
              shareIndex: index + 1,
              sealedSeedHash: kitHash,
            }),
          ),
        },
        key,
        asBufferSource(shares[index]),
      );
      kits.push({
        format: 'VTRSHRD2-KIT',
        version: 2,
        type: 'vaultro-guardian-share',
        kemSuite: KEM_SUITE,
        account: kitAccount,
        chainId: kitChainId,
        guardian,
        shareIndex: index + 1,
        threshold,
        totalShares: guardians.length,
        kemCiphertext: bytesToHex(cipherText),
        protectedShare: bytesToHex(new Uint8Array(encrypted)),
        protectedShareIv: bytesToHex(iv),
        sealedSeedHash: kitHash,
        createdAt: new Date().toISOString(),
      });
    } finally {
      sharedSecret.fill(0);
    }
  }

  return kits;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function parseGuardianKit(raw: unknown): GuardianKit {
  let value: unknown = raw;

  if (typeof raw === 'string') {
    if (raw.length > MAX_KIT_BYTES) throw new Error('Guardian kit is too large');
    try {
      value = JSON.parse(raw);
    } catch {
      throw new Error('Guardian kit is not valid JSON');
    }
  }

  if (!isRecord(value)) throw new Error('Guardian kit is not a JSON object');

  const format = String(value.format || '');
  const type = String(value.type || '');
  const version = Number(value.version);
  const account = String(value.account || '');
  const chainId = normalizeRecoveryChainId(String(value.chainId || ''));
  const guardian = String(value.guardian || '');
  const shareIndex = Number(value.shareIndex);
  const threshold = Number(value.threshold);
  const totalShares = Number(value.totalShares);
  const kemSuite = String(value.kemSuite || '');
  const kemCiphertext = String(value.kemCiphertext || '');
  const protectedShare = String(value.protectedShare || '');
  const protectedShareIv = String(value.protectedShareIv || '');
  const sealedSeedHash = String(value.sealedSeedHash || '');
  const createdAt = String(value.createdAt || '');

  if (format !== 'VTRSHRD2-KIT' || type !== 'vaultro-guardian-share' || version !== 2 || kemSuite !== KEM_SUITE) {
    throw new Error('Unrecognized guardian kit');
  }
  const isEvenHex = (value: string) => /^0x[a-fA-F0-9]+$/.test(value) && value.length % 2 === 0;
  if (
    !isEvenHex(kemCiphertext) ||
    hexToBytes(kemCiphertext as Hex).length !== ML_KEM_768_CIPHERTEXT_BYTES ||
    !isEvenHex(protectedShare) ||
    !isEvenHex(protectedShareIv) ||
    hexToBytes(protectedShareIv as Hex).length !== IV_BYTES
  ) {
    throw new Error('Guardian kit has invalid post-quantum share material');
  }
  if (!/^0x[a-fA-F0-9]{40}$/.test(account)) throw new Error('Guardian kit has an invalid account');
  if (!chainId) throw new Error('Guardian kit has an invalid chain');
  if (!/^0x[a-fA-F0-9]{40}$/.test(guardian)) throw new Error('Guardian kit has an invalid guardian');
  if (!Number.isInteger(shareIndex) || shareIndex < 1) throw new Error('Guardian kit has an invalid share index');
  if (!Number.isInteger(totalShares) || totalShares < 1 || totalShares > 10) {
    throw new Error('Guardian kit has an invalid share count');
  }
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > totalShares) {
    throw new Error('Guardian kit has an invalid threshold');
  }
  if (!/^0x[a-fA-F0-9]{64}$/.test(sealedSeedHash)) {
    throw new Error('Guardian kit has an invalid vault hash');
  }

  return {
    format,
    version: 2,
    type,
    kemSuite: kemSuite as typeof KEM_SUITE,
    account: account.toLowerCase(),
    chainId,
    guardian: guardian.toLowerCase(),
    shareIndex,
    threshold,
    totalShares,
    kemCiphertext: kemCiphertext.toLowerCase() as Hex,
    protectedShare: protectedShare.toLowerCase() as Hex,
    protectedShareIv: protectedShareIv.toLowerCase() as Hex,
    sealedSeedHash: sealedSeedHash.toLowerCase() as Hex,
    createdAt,
  };
}

export function validateGuardianKitsForVault(params: {
  kits: GuardianKit[];
  sealedSeed: Hex;
  account: string;
  chainId: string;
}): { threshold: number; totalShares: number; uniqueKits: GuardianKit[] } {
  const { kits, sealedSeed, account, chainId } = params;
  const expectedHash = keccak256(sealedSeed).toLowerCase();
  const expectedAccount = account.toLowerCase();
  const expectedChain = normalizeRecoveryChainId(chainId);

  const unique = new Map<number, GuardianKit>();
  let threshold = 0;
  let totalShares = 0;

  for (const kit of kits) {
    if (kit.account.toLowerCase() !== expectedAccount) {
      throw new Error('Guardian kit belongs to a different account');
    }
    if (kit.chainId !== expectedChain) {
      throw new Error('Guardian kit belongs to a different network');
    }
    if (kit.sealedSeedHash.toLowerCase() !== expectedHash) {
      throw new Error('Guardian kit does not match this recovery vault');
    }
    if (threshold && kit.threshold !== threshold) {
      throw new Error('Guardian kits use different thresholds');
    }
    if (totalShares && kit.totalShares !== totalShares) {
      throw new Error('Guardian kits use different guardian counts');
    }

    threshold = kit.threshold;
    totalShares = kit.totalShares;

    const existing = unique.get(kit.shareIndex);
    if (existing && existing.kemCiphertext.toLowerCase() !== kit.kemCiphertext.toLowerCase()) {
      throw new Error('Conflicting guardian shares for the same index');
    }
    unique.set(kit.shareIndex, kit);
  }

  if (threshold < 1 || totalShares < threshold) {
    throw new Error('Guardian kits are incomplete');
  }
  if (unique.size < threshold) {
    throw new Error(`Need ${threshold - unique.size} more guardian share(s)`);
  }

  return { threshold, totalShares, uniqueKits: Array.from(unique.values()) };
}

export async function combineGuardianKits(params: {
  kits: GuardianKit[];
  /** Guardian address (lowercase) -> ML-KEM-768 secret key. */
  guardianSecretKeys: Record<string, Uint8Array>;
  sealedSeed: Hex;
  account: string;
  chainId: string;
}): Promise<string> {
  const { uniqueKits } = validateGuardianKitsForVault(params);

  const shares: Uint8Array[] = [];
  const secrets: Uint8Array[] = [];
  try {
    for (const kit of uniqueKits) {
      const secretKey = params.guardianSecretKeys[kit.guardian];
      if (!secretKey) throw new Error(`Missing ML-KEM secret key for guardian ${kit.guardian}`);
      const sharedSecret = decapsulateMlKem768(hexToBytes(kit.kemCiphertext), secretKey);
      if (sharedSecret.length !== ML_KEM_768_SHARED_SECRET_BYTES) {
        sharedSecret.fill(0);
        throw new Error('Invalid ML-KEM-768 shared secret');
      }
      secrets.push(sharedSecret);

      const key = await crypto.subtle.importKey('raw', asBufferSource(sharedSecret), { name: 'AES-GCM' }, false, [
        'decrypt',
      ]);
      try {
        const plaintext = await crypto.subtle.decrypt(
          {
            name: 'AES-GCM',
            iv: asBufferSource(hexToBytes(kit.protectedShareIv)),
            additionalData: asBufferSource(
              guardianShareAad({
                account: params.account,
                chainId: kit.chainId,
                guardian: kit.guardian,
                shareIndex: kit.shareIndex,
                sealedSeedHash: kit.sealedSeedHash,
              }),
            ),
          },
          key,
          asBufferSource(hexToBytes(kit.protectedShare)),
        );
        const share = new Uint8Array(plaintext);
        if (share.length < MIN_SHARE_BYTES) throw new Error('Guardian kit share is too short');
        shares.push(share);
      } catch (error) {
        throw new Error(`Invalid guardian share for ${kit.guardian}: ${error instanceof Error ? error.message : error}`);
      }
    }

    const dataKey = await combine(shares);
    try {
      return await decryptRecoverySeedWithDataKey(params.sealedSeed, dataKey, params.account);
    } finally {
      dataKey.fill(0);
    }
  } finally {
    for (const share of shares) share.fill(0);
    for (const secret of secrets) secret.fill(0);
  }
}

export function guardianKitFileName(kit: GuardianKit): string {
  const index = String(kit.shareIndex).padStart(2, '0');
  return `vaultro-guardian-${index}-${kit.guardian.slice(2, 10)}.json`;
}

export function buildGuardianKitArchive(kits: GuardianKit[]): Uint8Array {
  if (!Array.isArray(kits) || kits.length === 0) {
    throw new Error('No guardian kits to archive');
  }

  const files: Record<string, Uint8Array> = {};
  for (const kit of kits) {
    files[guardianKitFileName(kit)] = strToU8(JSON.stringify(kit, null, 2));
  }
  return zipSync(files, { level: 0 });
}
