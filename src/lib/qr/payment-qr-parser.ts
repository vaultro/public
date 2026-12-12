import { isValidEvmAddress, isValidPositiveAmount } from '@vaultro/domain/rules';
import { ADDRESS_RE } from '@vaultro/shared/validation';

export interface ParsedPaymentQrPayload {
  address: string;
  amount?: string;
  currency?: string;
  chainId?: string;
  name?: string;
  handle?: string;
  invoiceId?: string;
}

const EVM_ADDRESS_REGEX = new RegExp(ADDRESS_RE.source.replace(/^\^|\$$/g, ''), 'g');

/** Hosts accepted in QR/deep-link payloads. Anything else is phishing-prone. */
const TRUSTED_HTTP_HOSTS = new Set([
  'vaultro.com.br',
  'app.vaultro.com.br',
  'www.vaultro.com.br',
  // buildPaymentLink() uses ENV.URLS.REGISTRY, so the app's own link must be
  // accepted when pasted back into Pay.
  'registry.vaultro.com.br',
  // vaultro.com.br is equally official; only these exact hosts are trusted.
  'vaultro.com.br',
  'www.vaultro.com.br',
  'registry.vaultro.com.br',
  'localhost',
  '127.0.0.1',
]);
/** vaultro://pay?... becomes https://pay/..., so these are path-like hosts. */
const TRUSTED_APP_HOSTS = new Set(['pay', 'approve', 'recover', 'invoice']);

function isTrustedPaymentHost(host: string, isAppScheme: boolean): boolean {
  const normalized = host.toLowerCase();
  // EIP-681 style: ethereum://0xADDRESS?...
  if (isValidEvmAddress(host)) return true;
  return TRUSTED_HTTP_HOSTS.has(normalized) || (isAppScheme && TRUSTED_APP_HOSTS.has(normalized));
}

function normalizeChainId(rawChainId: string | null): string | undefined | null {
  const value = rawChainId?.trim();
  if (!value) return undefined;
  if (/^0x[0-9a-fA-F]+$/.test(value) || /^\d+$/.test(value)) return value;
  return null; // explicitly invalid -> ambiguous link
}

function normalizeAmount(rawAmount: string | null): string | undefined {
  if (!rawAmount) return undefined;
  const amount = rawAmount.trim();
  return isValidPositiveAmount(amount) ? amount : undefined;
}

function normalizeCurrency(rawCurrency: string | null): string | undefined {
  if (!rawCurrency) return undefined;
  const normalized = rawCurrency.trim().toUpperCase();
  return /^[A-Z]{2,10}$/.test(normalized) ? normalized : undefined;
}

function extractAddress(rawValue: string): string | undefined {
  const matches = rawValue.match(EVM_ADDRESS_REGEX) || [];
  for (const candidate of matches) {
    if (isValidEvmAddress(candidate)) return candidate;
  }
  return undefined;
}

function normalizeHandle(rawHandle: string | null): string | undefined {
  if (!rawHandle) return undefined;
  const normalized = rawHandle.trim().replace(/^@+/, '').toLowerCase();
  if (!normalized) return undefined;
  return /^[a-z0-9](?:[a-z0-9._-]{1,22}[a-z0-9])?$/.test(normalized) ? normalized : undefined;
}

function parseUrlPayload(rawValue: string): ParsedPaymentQrPayload | null {
  const original = rawValue.trim();
  if (!original) return null;

  const isAppScheme = original.startsWith('vaultro://') || original.startsWith('ethereum://');
  const normalized = isAppScheme ? original.replace(/^(vaultro|ethereum):\/\//, 'https://') : original;

  try {
    const parsed = new URL(normalized);
    if (!isTrustedPaymentHost(parsed.hostname, isAppScheme)) return null;

    const params = parsed.searchParams;
    const chainId = normalizeChainId(params.get('chainId'));
    if (chainId === null) return null;
    const amount = normalizeAmount(params.get('amount') ?? params.get('value'));
    const currency = normalizeCurrency(params.get('currency'));
    const name = params.get('name')?.trim().slice(0, 64) || undefined;
    const invoiceId = params.get('invoice')?.trim() || params.get('invoiceId')?.trim() || undefined;
    const handleFromQuery = normalizeHandle(params.get('handle'));
    const path = decodeURIComponent(parsed.pathname || '').replace(/^\/+/, '');
    const handleFromPath = path.startsWith('@') ? normalizeHandle(path.slice(1)) : undefined;

    const queryAddress = params.get('address')?.trim();
    const address =
      (queryAddress && isValidEvmAddress(queryAddress) ? queryAddress : undefined) ||
      extractAddress(`${parsed.host} ${path}`);

    if (!address && !handleFromQuery && !handleFromPath && !invoiceId) return null;

    return {
      address: address || '',
      amount,
      currency,
      chainId,
      name,
      handle: handleFromQuery || handleFromPath,
      invoiceId,
    };
  } catch {
    return null;
  }
}

function parseSchemePayload(rawValue: string): ParsedPaymentQrPayload | null {
  const schemeMatch = rawValue.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/);
  if (!schemeMatch) return null;

  const scheme = schemeMatch[1].toLowerCase();
  if (scheme !== 'vaultro' && scheme !== 'ethereum') return null;

  const remainder = schemeMatch[2].trim();
  if (!remainder) return null;
  // A `vaultro://host/...` payload that reached here failed host validation.
  // `ethereum://0xADDRESS` is EIP-681 and is handled below.
  if (scheme === 'vaultro' && remainder.startsWith('//')) return null;

  const [rawPath, rawQuery = ''] = remainder.split('?');
  const params = new URLSearchParams(rawQuery);

  let pathAddress = rawPath.trim().replace(/^\/+/, '');
  try {
    pathAddress = decodeURIComponent(pathAddress);
  } catch {
    // Keep raw value when decoding fails.
  }
  pathAddress = pathAddress.split('@')[0].trim();

  let address: string | undefined;
  if (isValidEvmAddress(pathAddress)) {
    address = pathAddress;
  } else {
    address = extractAddress(pathAddress);
  }

  if (!address) {
    const queryAddress = params.get('address')?.trim();
    if (queryAddress && isValidEvmAddress(queryAddress)) {
      address = queryAddress;
    }
  }

  if (!address) {
    address = extractAddress(remainder);
  }

  if (!address) return null;

  const chainId = normalizeChainId(params.get('chainId'));
  if (chainId === null) return null;
  const amount = normalizeAmount(params.get('amount') ?? params.get('value'));
  const currency = normalizeCurrency(params.get('currency'));
  const name = params.get('name')?.trim().slice(0, 64) || undefined;
  const handle = normalizeHandle(params.get('handle'));
  const invoiceId = params.get('invoice')?.trim() || params.get('invoiceId')?.trim() || undefined;

  return { address, amount, currency, chainId, name, handle, invoiceId };
}

export function parsePaymentQrPayload(rawValue: string): ParsedPaymentQrPayload | null {
  const value = rawValue.trim();
  if (!value) return null;

  if (value.startsWith('@')) {
    const handle = normalizeHandle(value);
    return handle ? { address: '', handle } : null;
  }

  if (isValidEvmAddress(value)) {
    return { address: value };
  }

  const urlPayload = parseUrlPayload(value);
  if (urlPayload) return urlPayload;

  const schemePayload = parseSchemePayload(value);
  if (schemePayload) return schemePayload;

  // Never fall back to "find any address" for a URL/scheme payload: that would
  // resurrect a link already rejected by host or chain validation.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) return null;

  const fallbackAddress = extractAddress(value);
  if (!fallbackAddress) return null;

  return { address: fallbackAddress };
}
