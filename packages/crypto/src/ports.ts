/** Contratos mínimos entre o pacote e o app. Nenhuma dependência de runtime do app. */

export type Argon2Profile = 'mobile' | 'balanced' | 'desktop';

export interface Argon2HashParams {
  password: string;
  salt: Uint8Array;
  iterations: number;
  memorySize: number;
  parallelism: number;
  hashLength: number;
}

export interface Argon2VerifyParams extends Argon2HashParams {
  expected: Uint8Array;
}

export interface Argon2Runner {
  runArgon2id(params: Argon2HashParams): Promise<Uint8Array>;
  verifyArgon2id(params: Argon2VerifyParams): Promise<boolean>;
}

export interface Bip39SeedCache {
  getSeed(mnemonic: string): Uint8Array;
  getSeedAsync(mnemonic: string): Promise<Uint8Array>;
  getAccountsAsync(
    mnemonic: string,
    chain: 'ethereum' | 'bsc' | 'polygon' | 'arbitrum' | 'optimism',
    count: number,
    startIndex: number,
  ): Promise<{ seed: Uint8Array; accounts: Array<{
    address: string;
    privateKey: string;
    publicKey: string;
    path: string;
    index: number;
  }> }>;
  clear(): void;
}

export interface StoredArgon2KekParams {
  iterations: number;
  memorySize: number;
  parallelism: number;
  profile: Argon2Profile;
}

export interface KekStorageGetResult {
  vaultro_kek_salt?: number[] | Uint8Array | null;
  vaultro_kek_argon2_params?: StoredArgon2KekParams | null;
  vaultro_kek_kdf?: string | null;
}

export interface KekStorage {
  get(keys: Array<'vaultro_kek_salt' | 'vaultro_kek_argon2_params' | 'vaultro_kek_kdf'>): Promise<KekStorageGetResult>;
  set(items: {
    vaultro_kek_salt: number[];
    vaultro_kek_kdf: 'argon2id-v2-strict';
    vaultro_kek_argon2_params: StoredArgon2KekParams;
  }): Promise<void>;
}

export interface CryptoLogger {
  info(...args: unknown[]): void;
  success(...args: unknown[]): void;
  warn?(...args: unknown[]): void;
  error?(...args: unknown[]): void;
}
