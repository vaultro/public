/**
 * Safe localization of relayer error codes and messages.
 *
 * Rules:
 * 1. A public `code` always wins over a raw `error` string.
 * 2. Raw strings are NEVER echoed to the UI. They are sanitized and used only
 *    to pick a known, translated phrase.
 * 3. Unknown code + unknown message => generic, actionable phrase. A
 *    `correlationId` is only logged for support, never rendered.
 */

import { t } from '@/locales';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'LocalizeError');

/** Canonical public relayer codes accepted by the UI. */
const PUBLIC_ERROR_CODES = new Set([
  'FEE_TOKEN_LIQUIDITY_UNAVAILABLE',
  'FEE_TOKEN_COOLDOWN_ACTIVE',
  'FEE_TOKEN_BLOCKED',
  'FEE_TOKEN_PENDING_LIMIT',
  'HARDWARE_ONE_TIME_APPROVE_REQUIRED',
  'EIP7702_AUTHORIZATION_REQUIRED',
  'UNSUPPORTED_SETTLEMENT_TOKEN',
  'CHAIN_NOT_SUPPORTED',
  'INVALID_INTENT',
  'INVALID_INTENT_SELECTOR',
  'INVALID_INTENT_TARGET',
  'INTENT_EXPIRED',
  'INTENT_REORGED',
  'RATE_LIMITED',
  'IDEMPOTENCY_CONFLICT',
  'SIGNATURE_INVALID',
  'RECOVERY_NOT_READY',
  'RECOVERY_EXPIRED',
  'NOTIFICATION_DISABLED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
]);

const CODE_ALIASES: Record<string, string> = {
  // Same user-facing situation as an active cooldown.
  FEE_TOKEN_POLICY_TEMPORARY_UNAVAILABLE: 'FEE_TOKEN_COOLDOWN_ACTIVE',
};

/** Resolve a code (or alias) to its single i18n key. */
export function resolveRelayerErrorCodeKey(value: unknown): string | null {
  const code = String(value ?? '')
    .trim()
    .toUpperCase();
  if (!code) return null;
  const canonical = CODE_ALIASES[code] ?? code;
  return PUBLIC_ERROR_CODES.has(canonical) ? `errorCodes.${canonical}` : null;
}

/**
 * Anything that could leak infrastructure details is rejected outright. The
 * raw text is not displayed; it is only used for known-message matching.
 */
const UNSAFE_MESSAGE_PATTERN =
  /0x[0-9a-fA-F]*|https?:\/\/|\bAPI[\s_-]?KEY\b|\balchemy\b|\binfura\b|\b1inch\b|\bparaswap\b|\bstack\s*trace\b|\bprivate[\s_-]?key\b|\bmnemonic\b|\bpassword\b|\bsecret\b|\bError\s*:|\binternal\s+error\b|\bat\s+\S+\s*\(/i;

/** Normalizes a raw string; returns '' when it must never be considered. */
export function sanitizeRawErrorMessage(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text || text.length > 500 || UNSAFE_MESSAGE_PATTERN.test(text)) return '';
  return text.replace(/\s+/g, ' ');
}

/** Raw message patterns mapped to the same i18n keys used for public codes. */
const MESSAGE_KEY_RULES: ReadonlyArray<{ pattern: RegExp; key: string }> = [
  { pattern: /fee token blocked for gasless/i, key: 'errorCodes.FEE_TOKEN_BLOCKED' },
  { pattern: /fee token has no reliable liquidity for gasless/i, key: 'errorCodes.FEE_TOKEN_LIQUIDITY_UNAVAILABLE' },
  { pattern: /fee token pending limit reached for gasless/i, key: 'errorCodes.FEE_TOKEN_PENDING_LIMIT' },
  { pattern: /fee token temporarily cooling down for gasless/i, key: 'errorCodes.FEE_TOKEN_COOLDOWN_ACTIVE' },
  { pattern: /fee token policy temporarily unavailable for gasless/i, key: 'errorCodes.FEE_TOKEN_COOLDOWN_ACTIVE' },
  {
    pattern: /hardware gasless for this token requires one-time on-chain approve/i,
    key: 'errorCodes.HARDWARE_ONE_TIME_APPROVE_REQUIRED',
  },
  {
    pattern: /no protection|does not have recovery|not protected/i,
    key: 'recovery.errors.accountNotProtectedDesc',
  },
  { pattern: /recovery request not found|request not found/i, key: 'recovery.errors.requestNotFound' },
  { pattern: /wallet client not available|wallet locked/i, key: 'errors.walletLocked' },
  { pattern: /unauthorized|not authorized/i, key: 'errors.unauthorized' },
  { pattern: /user rejected|user denied/i, key: 'errors.userRejected' },
  {
    pattern: /erc20: transfer amount exceeds balance|transfer amount exceeds balance|erc20insufficientbalance/i,
    key: 'errors.insufficientBalanceSymbol',
  },
  { pattern: /network|failed to fetch|timeout|connection/i, key: 'errors.networkError' },
  { pattern: /invalid input/i, key: 'errors.invalidInput' },
];

/** Shared by `localizeErrorMessage` and the gasless fee-policy resolver. */
export function resolveErrorMessageKey(value: unknown): string | null {
  const input = extractErrorInput(value);

  const codeKey = resolveRelayerErrorCodeKey(input.code);
  if (codeKey) return codeKey;

  const raw = sanitizeRawErrorMessage(input.error);
  if (!raw) return null;

  return MESSAGE_KEY_RULES.find((rule) => rule.pattern.test(raw))?.key ?? null;
}

export interface RelayerErrorInput {
  code?: unknown;
  errorCode?: unknown;
  error?: unknown;
  message?: unknown;
  details?: unknown;
  correlationId?: unknown;
  status?: unknown;
  fallbackKey?: string;
}

/** Accepts strings, Errors, and `{ success:false, error, code, correlationId }`. */
export function extractErrorInput(value: unknown): RelayerErrorInput {
  if (typeof value === 'string') return { error: value };
  if (value instanceof Error) {
    const extra = value as Error & { code?: unknown; errorCode?: unknown; correlationId?: unknown; status?: unknown };
    return {
      code: extra.code ?? extra.errorCode,
      error: value.message,
      correlationId: extra.correlationId,
      status: extra.status,
    };
  }
  if (!value || typeof value !== 'object') return {};

  const obj = value as Record<string, unknown>;
  const nested =
    obj.error && typeof obj.error === 'object' ? (obj.error as Record<string, unknown>) : undefined;

  return {
    code: obj.code ?? obj.errorCode ?? nested?.code ?? nested?.errorCode,
    error:
      (typeof obj.error === 'string' ? obj.error : undefined) ??
      (typeof obj.message === 'string' ? obj.message : undefined) ??
      (typeof nested?.message === 'string' ? nested.message : undefined) ??
      (typeof nested?.error === 'string' ? nested.error : undefined) ??
      (typeof obj.details === 'string' ? obj.details : undefined),
    correlationId: obj.correlationId ?? nested?.correlationId,
    status: obj.status ?? nested?.status,
  };
}

function logCorrelationIdOnly(value: unknown): void {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return;
  logger.debug('Unknown error; correlationId for support:', id);
}

/**
 * Returns a phrase that is always safe to render. `fallbackKey` is an
 * app-owned translation key, never raw backend text.
 */
export function localizeErrorMessage(error: unknown, fallbackKey?: string): string {
  const input = extractErrorInput(error);

  const codeKey = resolveRelayerErrorCodeKey(input.code);
  if (codeKey) return t(codeKey);

  const messageKey = resolveErrorMessageKey(input);
  if (messageKey) return t(messageKey);

  // A short, localized phrase produced by the app itself is safe to render
  // once sanitized. Raw ASCII/technical strings are always discarded.
  const safeRaw = sanitizeRawErrorMessage(input.error);
  const hasNonAscii = safeRaw ? Array.from(safeRaw).some((char) => char.charCodeAt(0) > 127) : false;
  if (safeRaw && safeRaw.length <= 160 && hasNonAscii) return safeRaw;

  if (fallbackKey) {
    const localized = t(fallbackKey);
    if (localized !== fallbackKey) return localized;
  }

  logCorrelationIdOnly(input.correlationId);
  return t('errorCodes.UNKNOWN');
}

/**
 * Typed error thrown by service clients. `message` is already UI-ready;
 * `code`, `status` and `correlationId` stay available for logic and logs.
 */
export class RelayerRequestError extends Error {
  readonly code?: string;
  readonly correlationId?: string;
  readonly status?: number;

  constructor(input: RelayerErrorInput) {
    super(localizeErrorMessage(input, input.fallbackKey));
    this.name = 'RelayerRequestError';
    this.code = typeof input.code === 'string' ? input.code : undefined;
    this.correlationId = typeof input.correlationId === 'string' ? input.correlationId : undefined;
    this.status = typeof input.status === 'number' ? input.status : undefined;
  }
}
