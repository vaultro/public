/**
 * F05: verification of signed OTA update metadata before any bundle is downloaded.
 *
 * The download worker returns `version`, `url`, `sha256`, `channel` and a
 * P-256/ECDSA signature over a canonical payload. The public key is shipped with
 * the app; the private key stays in Cloudflare Secrets. A bundle without a
 * valid signature, with the wrong channel or with a malformed hash is rejected.
 */

import { OTA_UPDATE_CHANNEL, buildOtaRollbackPayload, buildOtaSignedPayload } from '@vaultro/domain/constants/ota-signing';
import { compareVersions } from '@/lib/version-compare';

export const OTA_SIGNATURE_ALGORITHM = 'ES256-P256-SHA256';

export interface OtaUpdateCandidate {
  version?: unknown;
  sequence?: unknown;
  url?: unknown;
  sha256?: unknown;
  channel?: unknown;
  signature?: unknown;
  rollbackFromVersion?: unknown;
  rollbackSignature?: unknown;
  up_to_date?: unknown;
}

export interface VerifiedOtaUpdate {
  version: string;
  sequence: string;
  url: string;
  sha256: string;
  rollbackFromVersion?: string;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function bytesFromBase64(value: string): ArrayBuffer {
  return toArrayBuffer(Uint8Array.from(atob(value), (char) => char.charCodeAt(0)));
}

function bytesFromText(value: string): ArrayBuffer {
  return toArrayBuffer(new TextEncoder().encode(value));
}

async function importPublicKey(publicKeyBase64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'spki',
    bytesFromBase64(publicKeyBase64),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
}

export async function verifyOtaSignature(input: {
  payload: string;
  signatureBase64: string;
  publicKeyBase64: string;
}): Promise<boolean> {
  try {
    const key = await importPublicKey(input.publicKeyBase64);
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      bytesFromBase64(input.signatureBase64),
      bytesFromText(input.payload),
    );
  } catch {
    return false;
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Fail-closed validation. Returns `null` for "no update" and throws for a
 * malformed or unsigned update so the caller never downloads the bundle.
 */
export async function verifyOtaUpdate(
  candidate: OtaUpdateCandidate,
  currentVersion: string,
  publicKeyBase64: string,
  trustedSequence = '0',
): Promise<VerifiedOtaUpdate | null> {
  if (candidate.up_to_date === true) return null;

  const version = typeof candidate.version === 'string' ? candidate.version.trim() : '';
  const sequence = typeof candidate.sequence === 'string' ? candidate.sequence.trim() : '';
  const url = typeof candidate.url === 'string' ? candidate.url.trim() : '';
  const sha256 = typeof candidate.sha256 === 'string' ? candidate.sha256.trim().toLowerCase() : '';
  const channel = typeof candidate.channel === 'string' ? candidate.channel.trim() : '';
  const signature = typeof candidate.signature === 'string' ? candidate.signature.trim() : '';
  const rollbackFromVersion = typeof candidate.rollbackFromVersion === 'string' ? candidate.rollbackFromVersion.trim() : '';
  const rollbackSignature = typeof candidate.rollbackSignature === 'string' ? candidate.rollbackSignature.trim() : '';

  if (!version || !sequence || !url || !sha256 || !signature) throw new Error('OTA_UPDATE_INCOMPLETE');
  if (!/^[1-9][0-9]{0,38}$/.test(sequence)) throw new Error('OTA_UPDATE_BAD_SEQUENCE');
  if (version === currentVersion) return null;
  if (channel !== OTA_UPDATE_CHANNEL) throw new Error('OTA_UPDATE_CHANNEL_MISMATCH');
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('OTA_UPDATE_BAD_HASH');
  if (!isHttpsUrl(url)) throw new Error('OTA_UPDATE_BAD_URL');
  if (!/^[A-Za-z0-9._-]+$/.test(version)) throw new Error('OTA_UPDATE_BAD_VERSION');

  const valid = await verifyOtaSignature({
    payload: buildOtaSignedPayload({ version, sha256, channel, sequence }),
    signatureBase64: signature,
    publicKeyBase64,
  });
  if (!valid) throw new Error('OTA_UPDATE_BAD_SIGNATURE');

  const sequenceNumber = BigInt(sequence);
  if (sequenceNumber <= BigInt(trustedSequence)) throw new Error('OTA_UPDATE_SEQUENCE_REPLAY');
  const isDowngrade = compareVersions(version, currentVersion) < 0;
  if (isDowngrade && (!rollbackFromVersion || rollbackFromVersion !== currentVersion || !rollbackSignature)) {
    throw new Error('OTA_UPDATE_DOWNGRADE_REJECTED');
  }

  if (rollbackFromVersion || rollbackSignature) {
    if (!rollbackFromVersion || !rollbackSignature || !/^[A-Za-z0-9._-]+$/.test(rollbackFromVersion)) {
      throw new Error('OTA_UPDATE_BAD_ROLLBACK_AUTHORIZATION');
    }
    const rollbackValid = await verifyOtaSignature({
      payload: buildOtaRollbackPayload({ version, sha256, channel, sequence, fromVersion: rollbackFromVersion }),
      signatureBase64: rollbackSignature,
      publicKeyBase64,
    });
    if (!rollbackValid) throw new Error('OTA_UPDATE_BAD_ROLLBACK_AUTHORIZATION');
  }

  return { version, sequence, url, sha256, ...(rollbackFromVersion ? { rollbackFromVersion } : {}) };
}
