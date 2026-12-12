/**
 * E15: privacy defaults and PII guard.
 *
 * The wallet ships with telemetry disabled. Any analytics payload must be
 * aggregated/hashed and pass `assertNoPii` before leaving the device.
 */

import { ADDRESS_RE } from '@vaultro/shared/validation';

export const PRIVACY_DEFAULTS = Object.freeze({
  analytics: false,
  errorReporting: false,
  crashReports: false,
});

export type PrivacySettings = typeof PRIVACY_DEFAULTS;

const PII_PATTERNS: Array<[string, RegExp]> = [
  ['email', /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
  ['ipv4', /\b\d{1,3}(?:\.\d{1,3}){3}\b/],
  ['ethereum-address', new RegExp(ADDRESS_RE.source.replace(/^\^|\$$/g, ''))],
];

/** Throws when a payload contains recognizable PII. */
export function assertNoPii(payload: unknown): void {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  for (const [name, pattern] of PII_PATTERNS) {
    if (pattern.test(text)) throw new Error(`PII detected in analytics payload: ${name}`);
  }
}

/** Deterministic, salted digest for aggregated counters (no raw identifiers). */
export async function aggregateKey(value: string, salt: string): Promise<string> {
  if (!salt) throw new Error('Analytics salt is required');
  const data = new TextEncoder().encode(`${salt}:${value}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
