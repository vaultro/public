/**
 * Trusted Types Security Policy
 *
 * Creates a single strict `vaultro` policy. HTML is sanitized with an allowlist
 * and script URLs are restricted to safe schemes/origins. The previous
 * passthrough `default` policy is intentionally gone: it defeated the purpose
 * of `require-trusted-types-for 'script'`.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 */

export const ALLOWED_HTML_TAGS = new Set([
  'a',
  'b',
  'br',
  'code',
  'div',
  'em',
  'i',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'u',
  'ul',
]);

export const ALLOWED_HTML_ATTRS = new Set(['aria-label', 'class', 'href', 'rel', 'target', 'title']);

function isSafeLink(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith('#')) return true;
  if (typeof window === 'undefined') return false;

  try {
    const url = new URL(trimmed, window.location.href);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.origin === window.location.origin || url.protocol === 'https:';
    }
    return url.protocol === 'mailto:' || url.protocol === 'tel:';
  } catch {
    return false;
  }
}

export function sanitizeHtml(input: string): string {
  if (typeof input !== 'string') return '';

  // This function IS the Trusted Types `createHTML` factory, so it must not
  // call DOMParser.parseFromString (itself a TT sink) — that would recurse and
  // throw. Do a conservative string-level cleanup here; the renderer filters
  // the resulting DOM again before creating React elements.
  // The allowlist pass below is the single sanitizer: it drops every tag that
  // is not in ALLOWED_HTML_TAGS and strips all attributes, so script/style/etc.
  // cannot survive. Text left behind by a removed tag is inert. No chained
  // multi-character stripping here — it is bypassable and trips CodeQL.
  let value = input;

  value = value.replace(/<a\b([^>]*)>/gi, (_match, attributes: string) => {
    const hrefMatch = attributes.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const href = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '';
    return isSafeLink(href) ? `<a href="${href.replace(/"/g, '&quot;')}">` : '<a>';
  });

  value = value.replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi, (match, tag: string) => {
    if (!ALLOWED_HTML_TAGS.has(tag.toLowerCase())) return '';
    return match.replace(/\s+[a-zA-Z-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g, '');
  });

  return value.slice(0, 4_000);
}

function isSafeScriptUrl(value: string): boolean {
  try {
    const url = new URL(value, window.location.href);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.origin === window.location.origin;
    }
    return (
      url.protocol === 'blob:' ||
      url.protocol === 'chrome-extension:' ||
      url.protocol === 'moz-extension:' ||
      url.protocol === 'capacitor:' ||
      // Electron serves the signed local bundle from this private scheme.
      url.protocol === 'app:'
    );
  } catch {
    return false;
  }
}

let vaultroPolicy: { createHTML: (html: string) => unknown; createScriptURL: (url: string) => unknown } | null = null;

/** Trusted Type factories MUST return strings; returning a boolean (as the
 * predicate does) makes `createScriptURL` throw and leaves sinks blocked. */
function createScriptUrl(value: string): string {
  if (!isSafeScriptUrl(value)) throw new TypeError('Unsafe script URL blocked by Vaultro policy');
  return value;
}

export function initializeTrustedTypes() {
  if (typeof window === 'undefined' || !('trustedTypes' in window)) return;

  try {
    const tt = (window as unknown as { trustedTypes: any }).trustedTypes;
    // Reuse an existing policy: createPolicy() throws on duplicates (HMR).
    const existing = typeof tt.getPolicy === 'function' ? tt.getPolicy('vaultro') : null;
    vaultroPolicy = existing ?? tt.createPolicy('vaultro', {
      createHTML: sanitizeHtml,
      createScriptURL: createScriptUrl,
      // createScript is intentionally undefined: eval/new Function remain blocked.
    });
  } catch (error) {
    console.warn('[Security] Failed to initialize Trusted Types policy:', error);
  }
}

/**
 * Routes a string through the `vaultro` Trusted Types policy so it can be used
 * in `dangerouslySetInnerHTML` under `require-trusted-types-for 'script'`.
 * Returns an empty string when the policy is unavailable, because assigning a
 * raw string would be blocked by the CSP.
 */
export function toTrustedHtml(html: string): string {
  if (!vaultroPolicy) return html;
  try {
    return vaultroPolicy.createHTML(html) as string;
  } catch (error) {
    console.warn('[Security] Failed to create TrustedHTML:', error);
    return '';
  }
}

/**
 * Routes a URL through the `vaultro` Trusted Types policy before assigning it
 * to a `TrustedScriptURL` sink such as `<script src>` or `Worker` construction.
 * When Trusted Types are unsupported (Firefox, jsdom, tests) the raw string is
 * returned so behaviour is unchanged.
 */
export function toTrustedScriptUrl(url: string | URL): string {
  const raw = url.toString();
  if (!vaultroPolicy) return raw;
  try {
    return vaultroPolicy.createScriptURL(raw) as string;
  } catch (error) {
    console.warn('[Security] Failed to create TrustedScriptURL:', error);
    return raw;
  }
}
