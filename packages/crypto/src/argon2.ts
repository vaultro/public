/** Argon2id derivação pura. O runner (worker/fallback) é injetado pelo app. */
import type { Argon2Profile, Argon2Runner } from './ports';

export type { Argon2Profile } from './ports';

export interface Argon2Params {
  password: string;
  salt: Uint8Array;
  iterations?: number;
  memorySize?: number;
  parallelism?: number;
  hashLength?: number;
}

export interface Argon2ProfileParams {
  iterations: number;
  memorySize: number;
  parallelism: number;
}

export interface Argon2BenchmarkResult extends Argon2ProfileParams {
  profile: Argon2Profile;
  durationMs: number;
}

export interface Argon2Facade {
  deriveKeyFromPassword(params: Argon2Params): Promise<Uint8Array>;
  verifyPassword(
    password: string,
    salt: Uint8Array,
    storedHash: Uint8Array,
    params?: Omit<Argon2Params, 'password' | 'salt'>,
  ): Promise<boolean>;
  benchmarkArgon2Profiles(password?: string): Promise<Argon2BenchmarkResult[]>;
}

const ARGON2_PROFILES: Record<Argon2Profile, Argon2ProfileParams> = {
  mobile: { iterations: 4, memorySize: 65536, parallelism: 1 },
  balanced: { iterations: 5, memorySize: 131072, parallelism: 2 },
  desktop: { iterations: 6, memorySize: 262144, parallelism: 2 },
};

export function detectArgon2Profile(): Argon2Profile {
  if (typeof navigator === 'undefined') return 'balanced';
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const deviceMemory = Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0);
  const cores = Number(navigator.hardwareConcurrency || 0);
  if (isMobileUa || (deviceMemory > 0 && deviceMemory <= 6) || (cores > 0 && cores <= 4)) return 'mobile';
  if ((deviceMemory >= 12 && cores >= 8) || (deviceMemory >= 16 && cores >= 6)) return 'desktop';
  return 'balanced';
}

export function getArgon2ProfileParams(profile: Argon2Profile): Argon2ProfileParams {
  return ARGON2_PROFILES[profile];
}

export function selectAdaptiveArgon2Params(): Argon2ProfileParams & { profile: Argon2Profile } {
  const profile = detectArgon2Profile();
  return { profile, ...getArgon2ProfileParams(profile) };
}

export function generateSalt(length = 32): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export function createArgon2(runner: Argon2Runner): Argon2Facade {
  async function deriveKeyFromPassword(params: Argon2Params): Promise<Uint8Array> {
    const {
      password,
      salt,
      iterations = 5,
      memorySize = 131072,
      parallelism = 2,
      hashLength = 32,
    } = params;
    try {
      const hash = await runner.runArgon2id({ password, salt, iterations, memorySize, parallelism, hashLength });
      const result = new Uint8Array(hash);
      if (result.length !== 32) throw new Error(`Argon2 produced ${result.length} bytes instead of 32`);
      return result;
    } catch (error) {
      throw new Error(`Failed to derive key: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async function verifyPassword(
    password: string,
    salt: Uint8Array,
    storedHash: Uint8Array,
    params?: Omit<Argon2Params, 'password' | 'salt'>,
  ): Promise<boolean> {
    const { iterations = 5, memorySize = 131072, parallelism = 2 } = params || {};
    try {
      return await runner.verifyArgon2id({
        password,
        salt,
        iterations,
        memorySize,
        parallelism,
        hashLength: 32,
        expected: storedHash,
      });
    } catch (error) {
      throw new Error(`Failed to derive key: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async function benchmarkArgon2Profiles(password = 'vaultro-benchmark'): Promise<Argon2BenchmarkResult[]> {
    const results: Argon2BenchmarkResult[] = [];
    for (const [profile, profileParams] of Object.entries(ARGON2_PROFILES) as Array<[Argon2Profile, Argon2ProfileParams]>) {
      const salt = generateSalt(32);
      const start = performance.now();
      await deriveKeyFromPassword({ password, salt, ...profileParams, hashLength: 32 });
      results.push({ profile, ...profileParams, durationMs: performance.now() - start });
    }
    return results;
  }

  return { deriveKeyFromPassword, verifyPassword, benchmarkArgon2Profiles };
}
