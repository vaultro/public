/**
 * E20: rate limit for seed/private-key export.
 *
 * Failed password attempts are tracked per account+type in memory. After the
 * configured number of failures the export is blocked for a cooldown window.
 * Successful unlock resets the counter.
 */

export const SECRET_REVEAL_MAX_FAILURES = 5;
export const SECRET_REVEAL_LOCK_MS = 15 * 60 * 1000;

export interface SecretRevealCheck {
  allowed: boolean;
  retryAfterMs: number;
  failures: number;
}

export function createSecretRevealGuard(now: () => number = Date.now) {
  const failures = new Map<string, number[]>();

  const prune = (key: string) => {
    const threshold = now() - SECRET_REVEAL_LOCK_MS;
    const recent = (failures.get(key) || []).filter((timestamp) => timestamp > threshold);
    if (recent.length) failures.set(key, recent);
    else failures.delete(key);
    return recent;
  };

  return {
    check(key: string): SecretRevealCheck {
      const attempts = prune(key);
      if (attempts.length < SECRET_REVEAL_MAX_FAILURES) {
        return { allowed: true, retryAfterMs: 0, failures: attempts.length };
      }
      const oldest = Math.min(...attempts);
      return {
        allowed: false,
        retryAfterMs: Math.max(0, SECRET_REVEAL_LOCK_MS - (now() - oldest)),
        failures: attempts.length,
      };
    },
    recordFailure(key: string): SecretRevealCheck {
      attemptsFor(key).push(now());
      return this.check(key);
    },
    reset(key: string): void {
      failures.delete(key);
    },
  };

  function attemptsFor(key: string): number[] {
    const attempts = prune(key);
    failures.set(key, attempts);
    return attempts;
  }
}

export const secretRevealGuard = createSecretRevealGuard();
