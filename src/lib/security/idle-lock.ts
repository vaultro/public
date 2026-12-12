/** Pure helpers for inactivity auto-lock (E18). */

export const AUTO_LOCK_OPTIONS = [0, 1, 5, 10, 15] as const;
export type AutoLockMinutes = (typeof AUTO_LOCK_OPTIONS)[number];

export function resolveAutoLockMinutes(settings: Record<string, unknown>): AutoLockMinutes {
  const candidate = Number(settings.autoLockMinutes);
  return (AUTO_LOCK_OPTIONS as readonly number[]).includes(candidate)
    ? (candidate as AutoLockMinutes)
    : 0;
}

/** Milliseconds left before locking. Zero means "lock now" or "disabled/immediate". */
export function computeAutoLockRemainingMs(params: {
  lastActivity: number;
  now: number;
  autoLockMinutes: AutoLockMinutes;
}): number {
  if (params.autoLockMinutes <= 0) return 0;
  const elapsed = Math.max(0, params.now - params.lastActivity);
  return Math.max(0, params.autoLockMinutes * 60_000 - elapsed);
}

/** Decides whether a background/focus-loss event should lock immediately. */
export function shouldLockImmediately(params: {
  lockOnClose: boolean;
  autoLockMinutes: AutoLockMinutes;
  elapsedMs: number;
}): boolean {
  if (!params.lockOnClose) return false;
  if (params.autoLockMinutes <= 0) return true;
  return params.elapsedMs >= params.autoLockMinutes * 60_000;
}
