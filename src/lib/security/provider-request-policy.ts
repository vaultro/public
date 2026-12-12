/**
 * Unified policy for the injected provider bridge.
 *
 * This module is the single source of truth shared by the content script,
 * the background worker and the contract tests. It owns:
 *  - the method allowlist (read-only methods only: dApp sessions are disabled);
 *  - the chain allowlist (the same chains enabled for on-chain execution);
 *  - pure validators for chain ids, persisted state and page-supplied params.
 *
 * Nothing in here trusts the page: callers must pass the *observed* origin and
 * sanitised values, never values copied from `event.data.origin`.
 */

import { analyzeUrl } from '@/lib/security/anti-phishing';
import { RPC_READ_METHODS } from '@vaultro/shared/rpc-config';

/**
 * Read-only methods exposed to dApps, derived from the gateway's single JSON-RPC
 * allowlist so the two can never drift apart. `wallet_getPermissions` is the
 * only extension-local exception: it is a permission read, not an RPC method
 * the gateway serves. Writes (`eth_sendRawTransaction`) and every signing
 * method (`eth_sign`, `personal_sign`, `eth_signTypedData*`, …) stay blocked.
 */
export const PROVIDER_READ_METHODS: ReadonlySet<string> = new Set([
  ...RPC_READ_METHODS,
  'wallet_getPermissions',
]);

/** Chains the wallet actually supports (mirrors the execution allowlist). */
export const PROVIDER_ALLOWED_CHAIN_IDS: ReadonlySet<number> = new Set([
  1, // Ethereum
  10, // Optimism
  56, // BNB Smart Chain
  137, // Polygon
  8453, // Base
  42161, // Arbitrum One
  43114, // Avalanche C-Chain
  11155111, // Sepolia (testnet)
] as const);

export const DEFAULT_PROVIDER_CHAIN_ID = '0x1';

const MAX_PARAM_DEPTH = 8;
const MAX_PARAM_ITEMS = 64;

export interface ProviderRequestDecision {
  allowed: boolean;
  code?: number;
  reason?: string;
}

/** Accept a hex (`0x1`) or decimal (`1`) chain id, reject everything else. */
export function normalizeChainId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string') return null;

  const raw = value.trim();
  if (/^0x[0-9a-f]+$/i.test(raw)) {
    const parsed = Number.parseInt(raw.slice(2), 16);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  if (/^\d+$/.test(raw)) {
    const parsed = Number(raw);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function isAllowedProviderChain(value: unknown): boolean {
  const chainId = normalizeChainId(value);
  return chainId !== null && PROVIDER_ALLOWED_CHAIN_IDS.has(chainId);
}

export function toHexChainId(value: unknown): string | null {
  const chainId = normalizeChainId(value);
  return chainId === null ? null : `0x${chainId.toString(16)}`;
}

/**
 * Validate a provider request against the unified allowlist.
 * `origin` must be the observed page origin (event.origin / sender.url),
 * never a value supplied by the page payload.
 */
export function evaluateProviderRequest(params: {
  method: string;
  origin?: string;
  trustedDomains?: readonly string[];
  chainId?: unknown;
}): ProviderRequestDecision {
  if (params.chainId !== undefined && params.chainId !== null && !isAllowedProviderChain(params.chainId)) {
    return { allowed: false, code: 4902, reason: 'VAULTRO_UNSUPPORTED_CHAIN' };
  }

  const origin = params.origin;
  if (origin) {
    const assessment = analyzeUrl(origin, params.trustedDomains);
    if (assessment.risk === 'high') {
      return { allowed: false, code: 4100, reason: 'VAULTRO_UNTRUSTED_ORIGIN' };
    }
  }

  if (typeof params.method !== 'string' || !PROVIDER_READ_METHODS.has(params.method)) {
    return { allowed: false, code: 4200, reason: 'VAULTRO_DAPP_REQUESTS_DISABLED' };
  }

  return { allowed: true };
}

/**
 * Read the chain id from a GET_STATE response without trusting its shape.
 * Returns `null` when the response is missing, malformed or not allowlisted.
 */
export function readChainIdFromStateResponse(response: unknown): string | null {
  if (!response || typeof response !== 'object') return null;
  const envelope = response as { success?: unknown; result?: unknown };
  if (envelope.success !== true) return null;
  if (!envelope.result || typeof envelope.result !== 'object') return null;

  const result = envelope.result as { chainId?: unknown; chain?: { chainId?: unknown } };
  const candidate = result.chainId ?? result.chain?.chainId;
  if (!isAllowedProviderChain(candidate)) return null;
  return toHexChainId(candidate);
}

/** Extract the chain id from the zustand-persisted store value. */
export function readChainIdFromPersistedStore(raw: unknown): string | null {
  let decoded: unknown = raw;
  // storageAdapter stores a JSON string; handle both single and double encoding.
  for (let pass = 0; pass < 2 && typeof decoded === 'string'; pass += 1) {
    try {
      decoded = JSON.parse(decoded);
    } catch {
      return null;
    }
  }
  if (!decoded || typeof decoded !== 'object') return null;

  const state = (decoded as { state?: unknown }).state ?? decoded;
  if (!state || typeof state !== 'object') return null;
  const source = state as {
    currentNetwork?: { chainId?: unknown };
    networks?: Record<string, { chainId?: unknown } | undefined>;
    selectedNetwork?: string;
    settings?: { chainId?: unknown; defaultChainId?: unknown };
  };

  const candidates = [
    source.currentNetwork?.chainId,
    typeof source.selectedNetwork === 'string' ? source.networks?.[source.selectedNetwork]?.chainId : undefined,
    source.settings?.chainId,
    source.settings?.defaultChainId,
  ];

  for (const candidate of candidates) {
    if (isAllowedProviderChain(candidate)) return toHexChainId(candidate);
  }
  return null;
}

/**
 * Convert page-supplied params into a JSON-safe array. Functions, symbols,
 * bigints, cyclic and oversized structures are dropped instead of forwarded.
 * Returns `null` when the payload cannot be safely relayed.
 */
export function sanitizeProviderParams(value: unknown): unknown[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_PARAM_ITEMS) return null;

  const seen = new WeakSet<object>();
  const sanitize = (input: unknown, depth: number): unknown => {
    if (depth > MAX_PARAM_DEPTH) return undefined;
    if (input === null || typeof input === 'boolean' || typeof input === 'string') return input;
    if (typeof input === 'number') return Number.isFinite(input) ? input : undefined;
    if (typeof input === 'object') {
      if (seen.has(input)) return undefined;
      seen.add(input);
      if (Array.isArray(input)) {
        if (input.length > MAX_PARAM_ITEMS) return undefined;
        return input.map((item) => sanitize(item, depth + 1)).filter((item) => item !== undefined);
      }
      const record: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(input)) {
        if (key.length > 128) continue;
        const safe = sanitize(item, depth + 1);
        if (safe !== undefined) record[key] = safe;
      }
      return record;
    }
    return undefined;
  };

  const result = value.map((item) => sanitize(item, 0));
  return result.some((item) => item === undefined) ? null : result;
}

/** Stable UUID v4 generator with a getRandomValues fallback for insecure contexts. */
export function createCryptoId(): string {
  const webCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (webCrypto && typeof webCrypto.randomUUID === 'function') return webCrypto.randomUUID();

  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    const bytes = webCrypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  throw new Error('[Vaultro] No cryptographically secure random source available');
}
