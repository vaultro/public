/** H08: pure policy for the lightweight DAST smoke. It checks observable
 * response properties, not source code, so it can run against any deployment. */

export type DastCheck = {
  id: string;
  ok: boolean;
  detail?: string;
};

const REQUIRED_HEADERS: Record<string, RegExp> = {
  'x-content-type-options': /^nosniff$/i,
  'referrer-policy': /^(strict-origin-when-cross-origin|no-referrer)$/i,
};

export function evaluateDastResponse(input: {
  url: string;
  status: number;
  headers: Headers;
  body: string;
  injectedMarker?: string;
}): DastCheck[] {
  const checks: DastCheck[] = [];
  checks.push({ id: 'status_200', ok: input.status === 200, detail: String(input.status) });

  for (const [name, pattern] of Object.entries(REQUIRED_HEADERS)) {
    const value = input.headers.get(name) ?? '';
    checks.push({ id: `header:${name}`, ok: pattern.test(value), detail: value || 'missing' });
  }

  const csp = input.headers.get('content-security-policy') ?? '';
  const cspMeta = /http-equiv=["']content-security-policy["']/i.test(input.body);
  checks.push({ id: 'csp_present', ok: csp.length > 0 || cspMeta, detail: csp ? 'header' : cspMeta ? 'meta' : 'missing' });

  const marker = input.injectedMarker;
  if (marker) {
    checks.push({ id: 'no_reflected_payload', ok: !input.body.includes(marker) });
  }

  checks.push({
    id: 'no_dev_bypass_marker',
    ok: !/DEV_BYPASS_AUTH|dev-bypass/i.test(`${input.body} ${csp}`),
  });

  return checks;
}

export function summarizeDast(checks: DastCheck[]): { total: number; failed: number; ok: boolean } {
  const failed = checks.filter((check) => !check.ok).length;
  return { total: checks.length, failed, ok: failed === 0 };
}
