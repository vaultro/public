/**
 * E11: local anti-phishing heuristics for URLs and addresses.
 *
 * The list of trusted domains is supplied by the caller (the app knows its own
 * domains). Detection is conservative: anything unusual is surfaced as a
 * warning, never as a silent block.
 */

import { ADDRESS_RE } from '@vaultro/shared/validation';

export type PhishingRisk = 'low' | 'medium' | 'high';

/** Stable codes so the UI can localize warnings without parsing strings. */
export type PhishingReasonCode =
  | 'invalid_url'
  | 'insecure_http'
  | 'homograph'
  | 'ip_literal'
  | 'typosquat'
  | 'invalid_address'
  | 'similar_contact';

export interface PhishingAssessment {
  risk: PhishingRisk;
  reasons: string[];
  codes: PhishingReasonCode[];
}

export const DEFAULT_TRUSTED_DOMAINS = [
  'vaultro.space',
  'app.vaultro.space',
  'recovery.vaultro.space',
  'relayer.vaultro.space',
  // Both apexes and their official subdomains are equally trusted.
  'vaultro.com.br',
  'app.vaultro.com.br',
  'recovery.vaultro.com.br',
  'relayer.vaultro.com.br',
] as const;

function hostnameOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Public suffixes with more than one label must not be mistaken for the
 * registrable domain: `vaultro.com.br` is the site, `com.br` is only the suffix.
 * Otherwise every `*.com.br` host would be treated as an official Vaultro site.
 */
const MULTI_LABEL_SUFFIXES = ['com.br', 'net.br', 'org.br', 'gov.br', 'co.uk', 'com.au', 'co.jp'] as const;

function registrableDomain(hostname: string): string {
  const parts = hostname.split('.');
  for (const suffix of MULTI_LABEL_SUFFIXES) {
    const suffixLabels = suffix.split('.').length;
    if (hostname.endsWith(`.${suffix}`) && parts.length > suffixLabels) {
      return parts.slice(-(suffixLabels + 1)).join('.');
    }
  }
  return parts.length >= 2 ? parts.slice(-2).join('.') : hostname;
}

function levenshtein(a: string, b: string): number {
  const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return matrix[a.length][b.length];
}

export function analyzeUrl(url: string, trustedDomains: readonly string[] = DEFAULT_TRUSTED_DOMAINS): PhishingAssessment {
  const reasons: string[] = [];
  const codes: PhishingReasonCode[] = [];
  const hostname = hostnameOf(url);
  if (!hostname) return { risk: 'high', reasons: ['URL could not be parsed'], codes: ['invalid_url'] };

  if (url.toLowerCase().startsWith('http://')) {
    reasons.push('insecure HTTP scheme');
    codes.push('insecure_http');
  }
  const hasNonAscii = [...hostname].some((char) => char.charCodeAt(0) > 127);
  if (hostname.startsWith('xn--') || hasNonAscii) {
    reasons.push('internationalized/punycode domain may be a homograph');
    codes.push('homograph');
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    reasons.push('IP address literal instead of a named domain');
    codes.push('ip_literal');
  }

  const base = registrableDomain(hostname);
  const trusted = trustedDomains.map((d) => registrableDomain(d.toLowerCase()));
  if (!trusted.includes(base)) {
    // Lookalike subdomains such as vaultro.evil.com must be high risk too:
    // the brand token in a subdomain is a classic phishing pattern.
    const subdomains = hostname.split('.').slice(0, -2);
    const brandInSubdomain = subdomains.some((label) => label.includes('vaultro'));
    const near = trusted.find((domain) => levenshtein(base, domain) <= 2);
    if (brandInSubdomain || near) {
      reasons.push(
        brandInSubdomain
          ? `subdomain of "${base}" impersonates the Vaultro brand`
          : `domain "${base}" closely resembles trusted domain "${near}"`,
      );
      codes.push('typosquat');
    }
  }

  if (codes.length === 0) return { risk: 'low', reasons, codes };
  const risk: PhishingRisk = codes.includes('homograph') || codes.includes('typosquat') ? 'high' : 'medium';
  return { risk, reasons, codes };
}

export function analyzeAddress(address: string, knownAddresses: readonly string[] = []): PhishingAssessment {
  const reasons: string[] = [];
  const codes: PhishingReasonCode[] = [];
  if (!ADDRESS_RE.test(address)) {
    return { risk: 'high', reasons: ['invalid address format'], codes: ['invalid_address'] };
  }

  const normalized = address.toLowerCase();
  for (const known of knownAddresses) {
    const candidate = known.toLowerCase();
    if (candidate === normalized) continue;
    const samePrefix = normalized.slice(0, 8) === candidate.slice(0, 8);
    const sameSuffix = normalized.slice(-6) === candidate.slice(-6);
    if (samePrefix || sameSuffix) {
      reasons.push(`address resembles known contact ${candidate.slice(0, 8)}…${candidate.slice(-6)} but differs`);
      codes.push('similar_contact');
    }
  }

  return codes.length === 0 ? { risk: 'low', reasons, codes } : { risk: 'high', reasons, codes };
}
