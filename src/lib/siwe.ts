/**
 * E07: minimal EIP-4361 (SIWE) message builder/validator.
 *
 * The wallet never stores a session; it builds and verifies a signed login
 * message with domain, nonce, chain, issue time and expiration. Replay
 * protection is delegated to the caller through `consumeNonce`.
 */

export interface SiweFields {
  domain: string;
  address: string;
  uri: string;
  version: string;
  chainId: number;
  nonce: string;
  issuedAt: string;
  expirationTime?: string;
  statement?: string;
}

import { ADDRESS_RE } from '@vaultro/shared/validation';

export function buildSiweMessage(fields: SiweFields): string {
  if (!ADDRESS_RE.test(fields.address)) throw new Error('Invalid SIWE address');
  if (!fields.domain || !fields.nonce) throw new Error('SIWE domain and nonce are required');
  if (fields.version !== '1') throw new Error('Unsupported SIWE version');

  const lines = [
    `${fields.domain} wants you to sign in with your Ethereum account:`,
    fields.address,
  ];
  if (fields.statement) lines.push('', fields.statement);
  lines.push('', `URI: ${fields.uri}`, `Version: ${fields.version}`, `Chain ID: ${fields.chainId}`, `Nonce: ${fields.nonce}`, `Issued At: ${fields.issuedAt}`);
  if (fields.expirationTime) lines.push(`Expiration Time: ${fields.expirationTime}`);
  return lines.join('\n');
}

export function parseSiweMessage(message: string): SiweFields | null {
  const lines = message.split('\n');
  if (lines.length < 7) return null;
  const header = lines[0].match(/^(.+) wants you to sign in with your Ethereum account:$/);
  if (!header) return null;

  const fields: Partial<SiweFields> = { domain: header[1], address: lines[1] };
  for (const line of lines.slice(2)) {
    const separator = line.indexOf(': ');
    if (separator < 0) continue;
    const key = line.slice(0, separator);
    const value = line.slice(separator + 2);
    switch (key) {
      case 'URI': fields.uri = value; break;
      case 'Version': fields.version = value; break;
      case 'Chain ID': fields.chainId = Number(value); break;
      case 'Nonce': fields.nonce = value; break;
      case 'Issued At': fields.issuedAt = value; break;
      case 'Expiration Time': fields.expirationTime = value; break;
      default: break;
    }
  }

  if (!fields.domain || !fields.address || !fields.uri || !fields.version || !fields.nonce || !fields.issuedAt) {
    return null;
  }
  if (!Number.isInteger(fields.chainId) || (fields.chainId ?? 0) <= 0) return null;
  return fields as SiweFields;
}

export interface SiweValidationOptions {
  domain: string;
  nonce: string;
  now?: Date;
  consumeNonce?: (nonce: string) => Promise<boolean>;
}

export interface SiweValidationResult {
  valid: boolean;
  reason?: string;
  fields?: SiweFields;
}

export async function validateSiweMessage(message: string, options: SiweValidationOptions): Promise<SiweValidationResult> {
  const fields = parseSiweMessage(message);
  if (!fields) return { valid: false, reason: 'malformed message' };
  const now = (options.now ?? new Date()).getTime();

  if (fields.domain !== options.domain) return { valid: false, reason: 'domain mismatch', fields };
  if (fields.nonce !== options.nonce) return { valid: false, reason: 'nonce mismatch', fields };
  if (!ADDRESS_RE.test(fields.address)) return { valid: false, reason: 'invalid address', fields };
  if (!/^https?:\/\//.test(fields.uri)) return { valid: false, reason: 'invalid URI scheme', fields };
  if (fields.version !== '1') return { valid: false, reason: 'unsupported version', fields };

  const issued = Date.parse(fields.issuedAt);
  if (Number.isNaN(issued) || issued > now + 60_000) return { valid: false, reason: 'invalid issuedAt', fields };
  if (fields.expirationTime) {
    const expires = Date.parse(fields.expirationTime);
    if (Number.isNaN(expires) || expires <= now) return { valid: false, reason: 'expired', fields };
  }
  if (options.consumeNonce && !(await options.consumeNonce(fields.nonce))) {
    return { valid: false, reason: 'nonce already used', fields };
  }
  return { valid: true, fields };
}

/** In-memory nonce store for tests and single-isolate consumers. */
export class MemorySiweNonceStore {
  private readonly used = new Map<string, number>();

  constructor(private readonly ttlMs = 5 * 60_000) {}

  async consume(nonce: string, now = Date.now()): Promise<boolean> {
    const expires = this.used.get(nonce);
    if (expires && expires > now) return false;
    this.used.set(nonce, now + this.ttlMs);
    return true;
  }
}
