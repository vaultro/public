/**
 * Dev Logger Utilities
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */

type LogLayer = 'ENGINE' | 'UI' | 'LIB' | 'PROVIDER' | 'STORE';

const LAYER_EMOJI: Record<LogLayer, string> = {
  ENGINE: '\u2699\uFE0F',
  UI: '\uD83D\uDDA5\uFE0F',
  LIB: '\uD83E\uDDF0',
  PROVIDER: '\uD83D\uDD0C',
  STORE: '\uD83D\uDCC1',
};

const mojibakePattern = /[ÃÂâð]/;
const utf8Decoder = new TextDecoder('utf-8', { fatal: false });

function repairMojibake(value: string): string {
  if (!mojibakePattern.test(value)) return value;

  try {
    const bytes = Uint8Array.from(value, (char) => char.charCodeAt(0) & 0xff);
    const repaired = utf8Decoder.decode(bytes);
    return repaired && !repaired.includes('\uFFFD') ? repaired : value;
  } catch {
    return value;
  }
}

function normalizeLogArg(arg: unknown): unknown {
  if (typeof arg === 'string') return repairMojibake(arg);
  return arg;
}

export function createScopedLogger(layer: LogLayer, scope: string) {
  const prefix = `${LAYER_EMOJI[layer]} [${layer}:${scope}]`;
  const normalize = (args: unknown[]) => args.map(normalizeLogArg);

  return {
    info: (...args: unknown[]) => console.log(prefix, ...normalize(args)),
    success: (...args: unknown[]) => console.log(`\u2705 ${prefix}`, ...normalize(args)),
    warn: (...args: unknown[]) => console.warn(`\u26A0\uFE0F ${prefix}`, ...normalize(args)),
    error: (...args: unknown[]) => console.error(`\u274C ${prefix}`, ...normalize(args)),
    // `console.debug` is stripped from production bundles (terser pure_funcs);
    // verbose diagnostics must not pollute the user console.
    debug: (...args: unknown[]) => console.debug(`\uD83D\uDD0E ${prefix}`, ...normalize(args)),
  };
}
