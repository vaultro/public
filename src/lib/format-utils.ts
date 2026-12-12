/**
 * Format utilities for consistent number formatting.
 * Key principle: truncate (not round) decimal values for fee/amount display.
 */
import { formatUnits } from 'viem';
import { currentIntlLocale } from '@/lib/format/locale';
import { t } from '@/locales';
import { truncateDecimals } from '@vaultro/domain/rules';

const SUPERSCRIPT_DIGITS = [
  '\u2070',
  '\u00B9',
  '\u00B2',
  '\u00B3',
  '\u2074',
  '\u2075',
  '\u2076',
  '\u2077',
  '\u2078',
  '\u2079',
] as const;

const CRYPTO_DISPLAY_CURRENCIES = new Set(['BTC', 'ETH', 'BNB', 'POL', 'AVAX', 'FTM']);

function toSuperscriptInt(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '\u2070';
  return String(Math.floor(value))
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[Number(ch)] ?? ch)
    .join('');
}

function toPlainDecimalString(value: number | string): string {
  const raw = String(value).trim();
  if (!raw) return '0';
  if (!/[eE]/.test(raw)) return raw;

  const sign = raw.startsWith('-') ? '-' : '';
  const unsigned = raw.replace(/^[+-]/, '');
  const [coeff, expPart] = unsigned.toLowerCase().split('e');
  const exponent = Number(expPart);
  if (!Number.isFinite(exponent)) return '0';

  const [intPartRaw, fracPartRaw = ''] = coeff.split('.');
  const digits = `${intPartRaw}${fracPartRaw}`.replace(/^0+/, '') || '0';
  const decimalIndex = intPartRaw.length + exponent;

  if (digits === '0') return '0';
  if (decimalIndex <= 0) return `${sign}0.${'0'.repeat(Math.abs(decimalIndex))}${digits}`;
  if (decimalIndex >= digits.length) return `${sign}${digits}${'0'.repeat(decimalIndex - digits.length)}`;
  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
}

function stripTrailingZeros(decimal: string): string {
  return decimal.includes('.') ? decimal.replace(/\.?0+$/, '') : decimal;
}

/**
 * Truncate a number to N decimal places and pad with zeros.
 * Always maintains the exact number of decimal places.
 * @param value The value to format
 * @param decimals Number of decimal places to keep
 * @returns Formatted string with exact decimal places (e.g., "0.000981")
 */
export function truncateDecimalsPadded(value: number | string, decimals: number = 6): string {
  return truncateDecimals(value, decimals);
}

/**
 * Format a number for display with truncation instead of rounding.
 * Removes trailing zeros.
 * @param value The value to format
 * @param decimals Number of decimal places to keep
 * @returns Formatted string without trailing zeros
 */
export function formatTruncated(value: number | string, decimals: number = 6): string {
  return stripTrailingZeros(truncateDecimals(value, decimals));
}

/**
 * Format display amounts while preserving visibility for very small non-zero values.
 * Example: 0.0000007123 -> 0.0(leading-zero-count in superscript)7123
 * @param value Decimal amount in human-readable units
 * @param decimals Max regular decimal places before switching to compact tiny format
 * @param tinySignificantDigits Digits to show after the compressed zero-run marker
 */
export function formatDisplayAmountSmart(
  value: number | string,
  decimals: number = 6,
  tinySignificantDigits: number = 4,
): string {
  const raw = toPlainDecimalString(value);
  if (!raw || raw === 'NaN' || raw === 'Infinity' || raw === '-Infinity') return '0';

  const sign = raw.startsWith('-') ? '-' : '';
  const unsigned = raw.replace(/^[+-]/, '');
  if (unsigned === '0' || /^0(?:\.0+)?$/.test(unsigned)) return '0';

  const [, fracPart = ''] = unsigned.split('.');
  if (!fracPart) return `${sign}${stripTrailingZeros(unsigned)}`;

  const regularDecimals = Math.max(0, Math.min(6, Math.floor(decimals)));
  const leadingZeros = (fracPart.match(/^0*/) || [''])[0].length;
  // Compact from 5 leading zeros on: 0.000001376 -> 0.0₅1376 (explorer style).
  if (leadingZeros < Math.max(1, regularDecimals - 1)) {
    return stripTrailingZeros(truncateDecimals(`${sign}${unsigned}`, regularDecimals));
  }

  const significantTail = fracPart.slice(leadingZeros);
  const visibleDigits = Math.max(1, Math.floor(tinySignificantDigits));
  const visible = (significantTail || '0')
    .slice(0, visibleDigits)
    .padEnd(visibleDigits, '0')
    .replace(/0+$/, '');
  return `${sign}0.0${toSuperscriptInt(leadingZeros)}${visible || '0'}`;
}

/**
 * Format fee display with consistent truncation.
 * Always shows exactly 6 decimals (with trailing zeros if needed).
 * @param value Fee value (typically in wei for native token)
 * @param decimals Token decimals (default 18 for native)
 * @returns Formatted fee string with exactly 6 decimals, no rounding
 */
export function formatFeeDisplay(value: string | bigint, decimals: number = 18): string {
  if (!value || value === '0' || value === 0n) return '0.000000';

  // Keep full precision: convert wei -> decimal string, never through Number.
  const readable = formatUnits(BigInt(value), decimals);
  const fraction = readable.split('.')[1] || '';
  const leadingZeros = (fraction.match(/^0*/) || [''])[0].length;
  const isNonZero = /[1-9]/.test(readable);

  if (isNonZero && leadingZeros >= 5) {
    return formatDisplayAmountSmart(readable, 6, 4);
  }

  return truncateDecimalsPadded(readable, 6);
}

/**
 * Get currency symbol based on code.
 * @param currency Currency code (USD, BRL, BTC, etc.)
 */
export function getCurrencySymbol(currency: string): string {
  const symbols: Record<string, string> = {
    USD: '$',
    BTC: '\u20BF',
    ETH: '\u039E',
    BNB: 'BNB',
    POL: 'POL',
    AVAX: 'AVAX',
    FTM: 'FTM',
    BRL: 'R$',
    EUR: '\u20AC',
    GBP: '\u00A3',
    TRY: '\u20BA',
    MXN: '$',
    ARS: '$',
    IDR: 'Rp',
    INR: '\u20B9',
    KRW: '\u20A9',
    JPY: '\u00A5',
  };

  return symbols[currency.toUpperCase()] || '$';
}

/**
 * Display precision by currency type.
 * Fiat stays compact (2 decimals), crypto quote currencies use more precision.
 */
export function getCurrencyDisplayDecimals(currency: string): number {
  const curr = currency.toUpperCase();
  if (curr === 'BTC') return 8;
  if (CRYPTO_DISPLAY_CURRENCIES.has(curr)) return 6;
  return 2;
}

/**
 * Format currency value with proper locale and decimals.
 * @param value The numerical value to format
 * @param currency Currency code
 */
export function formatCurrencyLocale(value: number, currency: string = 'USD'): string {
  const curr = currency.toUpperCase();
  const decimals = getCurrencyDisplayDecimals(curr);
  const locale = currentIntlLocale();

  const truncatedStr = truncateDecimals(value, decimals);
  const numValue = parseFloat(truncatedStr);

  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(numValue);
}

/* -------------------------------------------------------------------------- */
/* Canonical display formatters                                               */
/* -------------------------------------------------------------------------- */

export type AddressVariant = 'short' | 'compact' | 'long' | 'full';

export interface AddressFormatOptions {
  chars?: number;
  variant?: AddressVariant;
  emptyLabel?: string;
  ellipsis?: string;
}

const ADDRESS_VARIANT_CHARS: Record<AddressVariant, number> = {
  short: 4,
  compact: 6,
  long: 10,
  full: 40,
};

/**
 * Format an EVM address. Keeps the legacy numeric `chars` signature while
 * also accepting a variant for new call sites.
 */
export function formatAddress(
  address: string | null | undefined,
  charsOrOptions: number | AddressFormatOptions = 4,
): string {
  if (!address) return '';
  const options: AddressFormatOptions =
    typeof charsOrOptions === 'number' ? { chars: charsOrOptions } : charsOrOptions;
  if (options.variant === 'full') return address;
  const chars =
    options.chars ?? (options.variant ? ADDRESS_VARIANT_CHARS[options.variant] : 4);
  if (!Number.isFinite(chars) || chars <= 0 || address.length <= chars * 2 + 3) {
    return address;
  }
  return `${address.slice(0, chars + 2)}${options.ellipsis ?? '...'}${address.slice(-chars)}`;
}

/** Format a transaction hash with the standard 10/4 truncation. */
export function formatShortHash(hash: string | null | undefined, emptyLabel = '0x...'): string {
  if (!hash) return emptyLabel;
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 10)}...${hash.slice(-4)}`;
}

/** Canonical raw-amount formatter lives in @vaultro/shared/normalize. */

/** Relative time ("just now", "3m ago", …) with localized building blocks. */
export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  if (diff < 60_000) return t('history.justNow');
  if (diff < 3_600_000) {
    return `${Math.floor(diff / 60_000)}${t('history.minutesShort')} ${t('history.ago')}`;
  }
  if (diff < 86_400_000) {
    return `${Math.floor(diff / 3_600_000)}${t('history.hoursShort')} ${t('history.ago')}`;
  }
  return formatTimestamp(timestamp, undefined, now);
}

/** History-style timestamp: relative when recent, numeric dd/MM otherwise. */
export function formatTimestamp(timestamp: number, locale?: string, now: number = Date.now()): string {
  const diff = now - timestamp;
  if (diff < 60_000) return t('history.justNow');
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}${t('history.minutesShort')} ${t('history.ago')}`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}${t('history.hoursShort')} ${t('history.ago')}`;

  const resolvedLocale =
    locale || (typeof navigator === 'undefined' ? currentIntlLocale() : navigator.language || 'en-US');
  try {
    return new Date(timestamp).toLocaleDateString(resolvedLocale, { day: '2-digit', month: '2-digit' });
  } catch {
    return new Date(timestamp).toLocaleDateString('en-US', { day: '2-digit', month: '2-digit' });
  }
}

/** Compact date+time label used by notification lists. */
export function formatTimeLabel(timestamp: number, locale?: string, includeYear = false): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      ...(includeYear ? { year: 'numeric' } : {}),
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

/** Currency with symbol, using Intl and truncation (legacy lib/utils signature). */
export function formatCurrency(amount: number | string, currency: string = 'USD'): string {
  const number = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(number)) return '$0.00';
  const truncated = parseFloat(truncateDecimals(number, 2));
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(truncated);
  } catch {
    return `$${truncated.toFixed(2)}`;
  }
}
