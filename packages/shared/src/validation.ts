import type { Context } from 'hono';
import { z } from 'zod';

/** Normaliza strings vazias para null antes do parse zod. */
export const emptyToNull = (value: unknown): unknown =>
  value === '' || value === undefined ? null : value;

import { bytesToBase64Url, base64UrlToBytes } from '@vaultro/crypto/utils';
import { CORRELATION_ID_HEADER, getCorrelationId } from './correlation';
import { publicError } from './error-codes';

/**
 * Shared request validation primitives for the Vaultro Workers.
 *
 * Every mutable endpoint parses its body through a schema before touching
 * storage, RPC or fee policy. The public error shape is stable across workers
 * and uses only closed-set codes:
 *
 *   400 {
 *     success: false,
 *     error: 'Invalid intent',
 *     code: 'INVALID_INTENT',
 *     correlationId: '<uuid>'
 *   }
 *
 * Field names and Zod issue codes are written to the server log for diagnosis;
 * `field` and `details` are never part of the public response.
 */

export const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

/** Escapes untrusted text before it is embedded in Telegram/admin HTML. */
export function escapeHtml(input: unknown, emptyLabel = ''): string {
  const value = input === null || input === undefined || input === '' ? emptyLabel : String(input);
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
const HEX_DATA_RE = /^0x[0-9a-fA-F]+$/;
// 64-byte EIP-2098, 65-byte ECDSA and longer smart-account signatures.
const SIGNATURE_RE = /^0x[0-9a-fA-F]{128,8192}$/;
const CHAIN_ID_RE = /^(0x[0-9a-fA-F]{1,16}|[0-9]{1,20})$/;

export type ValidationIssue = {
  field: string;
  code: string;
  message: string;
};

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; issues: ValidationIssue[] };

export type JsonBodyResult<T> = { ok: true; data: T } | { ok: false; response: Response };

export type FormBodyResult<T> = { ok: true; data: T } | { ok: false; response: Response };

export const evmAddressSchema = z.string().trim().regex(ADDRESS_RE, 'invalid_address');
export const normalizedAddressSchema = evmAddressSchema.transform((value) => value.toLowerCase());
export const txHashSchema = z.string().trim().regex(TX_HASH_RE, 'invalid_tx_hash');
export const hexDataSchema = z.string().trim().regex(HEX_DATA_RE, 'invalid_hex_data');
export const hexSignatureSchema = z.string().trim().regex(SIGNATURE_RE, 'invalid_signature');

export const chainIdSchema = z
  .string()
  .trim()
  .regex(CHAIN_ID_RE, 'invalid_chain_id')
  .refine((value) => {
    const parsed = value.startsWith('0x') ? Number.parseInt(value, 16) : Number.parseInt(value, 10);
    return Number.isSafeInteger(parsed) && parsed > 0;
  }, 'invalid_chain_id');

/**
 * Chain ids arrive as hex strings from the wallet and as decimal strings from
 * the gas learner. Both are normalized to the original trimmed string so the
 * caller keeps its existing lookup semantics.
 */
export const chainIdLikeSchema = z
  .union([z.string(), z.number().int().nonnegative()])
  .transform((value) => String(value).trim())
  .refine((value) => CHAIN_ID_RE.test(value), 'invalid_chain_id')
  .refine((value) => {
    const parsed = value.startsWith('0x') ? Number.parseInt(value, 16) : Number.parseInt(value, 10);
    return Number.isSafeInteger(parsed) && parsed > 0;
  }, 'invalid_chain_id');

export const uintStringSchema = z
  .union([z.string(), z.number().int().nonnegative()])
  .transform((value) => String(value).trim())
  .refine((value) => /^[0-9]+$/.test(value), 'invalid_uint');

export const boolishSchema = z.union([z.boolean(), z.string(), z.number()]);

export const deviceIdSchema = z.string().trim().min(8, 'device_id_too_short').max(256, 'device_id_too_long');

export const authTokenSchema = z.string().trim().max(512, 'auth_token_too_long');

export const languageSchema = z
  .string()
  .trim()
  .min(2, 'invalid_language')
  .max(16, 'invalid_language')
  .regex(/^[a-zA-Z-]+$/, 'invalid_language');

/** A JSON object that keeps unknown keys (proxy passthrough, intent extras). */
export const jsonObjectSchema = z.looseObject({});

/** Positive decimal amount with up to 6 fractional digits; keeps the original string. */
export const decimalAmountSchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .refine((value) => /^\d+(?:[.,]\d{1,6})?$/.test(value), 'invalid_amount')
  .refine((value) => Number(value.replace(',', '.')) > 0, 'invalid_amount');

/** Hard ceiling for page offsets. Larger values are rejected with 400. */
export const MAX_PAGE_OFFSET = 10_000;

/**
 * `limit` is parsed from a query string, so it must coerce before validating.
 * Missing/empty values fall back to the endpoint default; anything that is not
 * a positive integer inside the endpoint cap is rejected.
 */
export function boundedLimitSchema(defaultLimit: number, maxLimit: number) {
  return z.preprocess(
    (value) => (value === undefined || value === null || value === '' ? defaultLimit : value),
    z.coerce
      .number({ error: 'invalid_limit' })
      .int('invalid_limit')
      .min(1, 'invalid_limit')
      .max(maxLimit, 'invalid_limit'),
  );
}

/** Offset is zero-based and capped so a scan cannot walk an unbounded table. */
export function boundedOffsetSchema(defaultOffset = 0, maxOffset = MAX_PAGE_OFFSET) {
  return z.preprocess(
    (value) => (value === undefined || value === null || value === '' ? defaultOffset : value),
    z.coerce
      .number({ error: 'invalid_offset' })
      .int('invalid_offset')
      .min(0, 'invalid_offset')
      .max(maxOffset, 'invalid_offset'),
  );
}

export type PaginationSchemaOptions = {
  defaultLimit: number;
  maxLimit: number;
  defaultOffset?: number;
  maxOffset?: number;
};

export function paginationSchema(options: PaginationSchemaOptions) {
  return z.object({
    limit: boundedLimitSchema(options.defaultLimit, options.maxLimit),
    offset: boundedOffsetSchema(options.defaultOffset, options.maxOffset),
  });
}

export type PageCursor = {
  createdAt: number;
  id: string;
};

/** Opaque, URL-safe keyset cursor (`createdAt` + stable id). */
export function encodePageCursor(cursor: PageCursor): string {
  const json = JSON.stringify({ t: cursor.createdAt, id: cursor.id });
  return bytesToBase64Url(new TextEncoder().encode(json));
}

export function decodePageCursor(value: string): PageCursor | null {
  if (!value || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded = new TextDecoder().decode(base64UrlToBytes(value) ?? new Uint8Array());
    const parsed = JSON.parse(decoded) as { t?: unknown; id?: unknown };
    if (typeof parsed?.t !== 'number' || !Number.isSafeInteger(parsed.t) || parsed.t < 0) return null;
    if (typeof parsed?.id !== 'string' || parsed.id.length < 1 || parsed.id.length > 128) return null;
    return { createdAt: parsed.t, id: parsed.id };
  } catch {
    return null;
  }
}

export function formatZodError(error: z.ZodError): ValidationIssue[] {
  return error.issues.slice(0, 5).map((issue) => ({
    field: issue.path.length > 0 ? issue.path.map(String).join('.') : 'body',
    code: issue.code,
    message: issue.message,
  }));
}

export function validateBody<T>(schema: z.ZodType<T>, raw: unknown): ValidationResult<T> {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  return { ok: false, issues: formatZodError(parsed.error) };
}

/**
 * Public 400 envelope plus an internal diagnostic log. Issue messages and
 * submitted values never leave the worker; only field names/codes are logged.
 */
function validationErrorResponse(c: Context, issues: ValidationIssue[] = []): Response {
  if (issues.length > 0) {
    console.warn(
      '[Validation] request rejected',
      issues.map(({ field, code }) => ({ field, code })),
    );
  }
  // Test doubles and early middleware may not expose `get`; publicError then
  // mints a fresh correlation ID instead of throwing.
  const correlationId = typeof (c as { get?: unknown }).get === 'function' ? getCorrelationId(c) : undefined;
  const body = publicError(400, 'INVALID_INTENT', { correlationId });
  return c.json(body, 400, { [CORRELATION_ID_HEADER]: body.correlationId });
}

export function invalidBodyResponse(c: Context, issues: ValidationIssue[]): Response {
  return validationErrorResponse(c, issues);
}

export type QueryResult<T> = { ok: true; data: T } | { ok: false; response: Response };

export function invalidQueryResponse(c: Context, issues: ValidationIssue[]): Response {
  return validationErrorResponse(c, issues);
}

/** Parses `c.req.query()` through a schema and returns the stable 400 shape. */
export function readQuery<T>(c: Context, schema: z.ZodType<T>): QueryResult<T> {
  const result = validateBody(schema, c.req.query());
  if (result.ok) return result;
  return { ok: false, response: invalidQueryResponse(c, result.issues) };
}

export function invalidJsonResponse(c: Context): Response {
  return validationErrorResponse(c);
}

export async function readJsonBody<T>(c: Context, schema: z.ZodType<T>): Promise<JsonBodyResult<T>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, response: invalidJsonResponse(c) };
  }

  const result = validateBody(schema, raw);
  if (result.ok) return result;
  return { ok: false, response: invalidBodyResponse(c, result.issues) };
}

function formDataToRecord(form: FormData): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  form.forEach((value, key) => {
    // File fields are not accepted by any admin form: only text values are
    // meaningful, and a File must never be coerced into a string that reaches
    // storage or an audit event.
    if (typeof value !== 'string') return;
    const existing = record[key];
    if (existing === undefined) {
      record[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      record[key] = [existing, value];
    }
  });
  return record;
}

/**
 * Form (HTML admin panel) equivalent of `readJsonBody`. Repeated field names
 * become arrays so Zod can bound multi-select fields; a schema failure uses the
 * same stable public `INVALID_INTENT` 400 envelope as JSON endpoints. The returned error
 * contains no field names, details or submitted values.
 */
export async function readForm<T>(c: Context, schema: z.ZodType<T>): Promise<FormBodyResult<T>> {
  let raw: Record<string, unknown>;
  try {
    raw = formDataToRecord(await c.req.formData());
  } catch {
    // Keep compatibility with runtimes that cannot parse the submitted
    // content-type as FormData (the previous admin handlers used parseBody).
    const parsed = await c.req.parseBody();
    raw = { ...(parsed as Record<string, unknown>) };
  }

  const result = validateBody(schema, raw);
  if (result.ok) return result;
  return { ok: false, response: invalidBodyResponse(c, result.issues) };
}

/**
 * For internal triggers that are called with no body (cron/external scheduler).
 * An empty body yields `fallback`; any non-empty body must still match the schema.
 */
export async function readOptionalJsonBody<T>(
  c: Context,
  schema: z.ZodType<T>,
  fallback: T,
): Promise<JsonBodyResult<T>> {
  let text: string;
  try {
    text = await c.req.text();
  } catch {
    return { ok: false, response: invalidJsonResponse(c) };
  }

  if (!text.trim()) return { ok: true, data: fallback };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, response: invalidJsonResponse(c) };
  }

  const result = validateBody(schema, raw);
  if (result.ok) return result;
  return { ok: false, response: invalidBodyResponse(c, result.issues) };
}
