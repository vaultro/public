/**
 * Small, dependency-free semantic version comparator for remote-config checks.
 * Avoids lexicographic comparisons such as "1.10.0" < "1.9.0".
 */
export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

export function parseVersion(raw: unknown): ParsedVersion | null {
  if (typeof raw !== 'string') return null;
  const match = raw
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (![major, minor, patch].every(Number.isSafeInteger)) return null;
  return { major, minor, patch, prerelease: match[4] ? match[4].split('.') : [] };
}

/** Returns -1 when a < b, 0 when equal, 1 when a > b. Invalid input sorts low. */
export function compareVersions(a: unknown, b: unknown): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left && !right) return 0;
  if (!left) return -1;
  if (!right) return 1;

  const core = [left.major - right.major, left.minor - right.minor, left.patch - right.patch];
  for (const delta of core) {
    if (delta !== 0) return delta > 0 ? 1 : -1;
  }

  // A version without prerelease is newer than one with a prerelease.
  if (left.prerelease.length === 0 && right.prerelease.length === 0) return 0;
  if (left.prerelease.length === 0) return 1;
  if (right.prerelease.length === 0) return -1;

  const length = Math.max(left.prerelease.length, right.prerelease.length);
  for (let index = 0; index < length; index += 1) {
    const aPart = left.prerelease[index];
    const bPart = right.prerelease[index];
    if (aPart === undefined) return -1;
    if (bPart === undefined) return 1;
    if (aPart === bPart) continue;
    const aNumeric = /^\d+$/.test(aPart);
    const bNumeric = /^\d+$/.test(bPart);
    if (aNumeric && bNumeric) {
      const delta = Number(aPart) - Number(bPart);
      return delta > 0 ? 1 : -1;
    }
    if (aNumeric) return -1;
    if (bNumeric) return 1;
    return aPart > bPart ? 1 : -1;
  }
  return 0;
}
