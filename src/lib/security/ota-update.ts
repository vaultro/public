/**
 * F05: verification of signed OTA update metadata before any bundle is downloaded.
 *
 * The download worker returns `version`, `url`, `sha256`, `channel` and a
 * P-256/ECDSA signature over a canonical payload. The public key is shipped with
 * the app; the private key stays in Cloudflare Secrets. A bundle without a
 * valid signature, with the wrong channel or with a malformed hash is rejected.
 */

export const OTA_UPDATE_CHANNEL = 'stable';
export const OTA_SIGNATURE_ALGORITHM = 'ES256-P256-SHA256';

export interface OtaUpdateCandidate {
  version?: unknown;
  url?: unknown;
  sha256?: unknown;
  channel?: unknown;
  signature?: unknown;
  up_to_date?: unknown;
}

export interface VerifiedOtaUpdate {
  version: string;
  url: string;
  sha256: string;
}

export function buildOtaSignedPayload(input: { version: string; sha256: string; channel: string }): string {
  return `vaultro-ota:v1\n${input.channel}\n${input.version}\n${input.sha256.toLowerCase()}`;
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
): Promise<VerifiedOtaUpdate | null> {
  if (candidate.up_to_date === true) return null;

  const version = typeof candidate.version === 'string' ? candidate.version.trim() : '';
  const url = typeof candidate.url === 'string' ? candidate.url.trim() : '';
  const sha256 = typeof candidate.sha256 === 'string' ? candidate.sha256.trim().toLowerCase() : '';
  const channel = typeof candidate.channel === 'string' ? candidate.channel.trim() : '';
  const signature = typeof candidate.signature === 'string' ? candidate.signature.trim() : '';

  if (!version || !url || !sha256 || !signature) throw new Error('OTA_UPDATE_INCOMPLETE');
  if (version === currentVersion) return null;
  if (channel !== OTA_UPDATE_CHANNEL) throw new Error('OTA_UPDATE_CHANNEL_MISMATCH');
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('OTA_UPDATE_BAD_HASH');
  if (!isHttpsUrl(url)) throw new Error('OTA_UPDATE_BAD_URL');
  if (!/^[A-Za-z0-9._-]+$/.test(version)) throw new Error('OTA_UPDATE_BAD_VERSION');

  const valid = await verifyOtaSignature({
    payload: buildOtaSignedPayload({ version, sha256, channel }),
    signatureBase64: signature,
    publicKeyBase64,
  });
  if (!valid) throw new Error('OTA_UPDATE_BAD_SIGNATURE');

  return { version, url, sha256 };
}
