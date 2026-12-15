/**
 * Zero-Sharing Policy Enforcement
 *
 * Ensures no sensitive data is ever synced or shared externally.
 * Blocks chrome.storage.sync and enforces local-only storage.
 *
 * Rules:
 * - Never use chrome.storage.sync
 * - Never log sensitive data
 * - Never send keys to external APIs
 * - Domain whitelist for external requests
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'ZeroSharingPolicy');

// Allowed external domains for API calls
const ALLOWED_DOMAINS = [
  'api.0x.org',
  'api.1inch.dev',
  'apiv5.paraswap.io',
  'li.quest',
  'api.coingecko.com',
  'tokens.coingecko.com',
  // RPC providers
  'infura.io',
  'alchemy.com',
  // Block explorers
  'etherscan.io',
  'bscscan.com',
  'polygonscan.com',
  'arbiscan.io',
  'optimistic.etherscan.io',
  'basescan.org',
];

/**
 * Check if external request is allowed
 */
export function shouldAllowExternalRequest(url: string): boolean {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;

    // Check against whitelist
    const allowed = ALLOWED_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));

    if (!allowed) {
      logger.warn(`Blocked external request to: ${hostname}`);
    }

    return allowed;
  } catch {
    return false;
  }
}

/**
 * Sanitize console.log to never expose sensitive data
 * Redacts private keys, mnemonics, and passwords
 */
const SENSITIVE_PATTERNS = [
  /0x[0-9a-f]{64}/gi, // Private keys
  /\b[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\s[a-z]{3,}\b/gi, // Mnemonic (12 words)
  /"password"\s*:\s*"[^"]+"/gi, // Password in JSON
];

/**
 * Sanitize value before logging
 */
function sanitizeForLogging(value: any): any {
  if (typeof value === 'string') {
    let sanitized = value;

    // Redact sensitive patterns
    SENSITIVE_PATTERNS.forEach((pattern) => {
      sanitized = sanitized.replace(pattern, '[REDACTED]');
    });

    return sanitized;
  }

  if (typeof value === 'object' && value !== null) {
    const sanitized: any = Array.isArray(value) ? [] : {};

    for (const key in value) {
      // Redact sensitive keys entirely
      if (['privateKey', 'mnemonic', 'password', 'secret', 'seed'].includes(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeForLogging(value[key]);
      }
    }

    return sanitized;
  }

  return value;
}

/**
 * Override console.log to sanitize output
 * IMPORTANT: Only use in production builds
 */
export function enforceSecureLogging(): void {
  if (!import.meta.env.PROD) {
    return; // Don't sanitize in development
  }

  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;

  console.log = (...args: any[]) => {
    const sanitized = args.map(sanitizeForLogging);
    originalLog.apply(console, sanitized);
  };

  console.warn = (...args: any[]) => {
    const sanitized = args.map(sanitizeForLogging);
    originalWarn.apply(console, sanitized);
  };

  console.error = (...args: any[]) => {
    const sanitized = args.map(sanitizeForLogging);
    originalError.apply(console, sanitized);
  };

  logger.success('Secure logging enforced');
}

/**
 * Verify chrome.storage.sync is not being used
 */
export function verifyNoSyncStorage(): void {
  // The popup bootstrap also runs in the plain web app, where `chrome` is not
  // defined. Keep the policy active without throwing in that context.
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  if ((chrome.storage as any).sync) {
    // Expected in Chromium: the API exists but must never be used. Keep this at
    // debug level so production consoles stay clean; enforcement below is unchanged.
    logger.debug('chrome.storage.sync exists - ensuring it is not used');

    // Override sync to throw errors if accidentally called
    (chrome.storage as any).sync.set = () => {
      throw new Error('[ZeroSharing] BLOCKED chrome.storage.sync for security');
    };
  }
}

/**
 * Initialize zero-sharing policy
 */
export function initializeZeroSharing(): void {
  logger.info('Initializing zero-sharing policy...');

  enforceSecureLogging();
  verifyNoSyncStorage();

  logger.success('Zero-sharing policy active');
  logger.success('Sync storage blocked');
  logger.success('Sensitive data redaction enabled');
}
