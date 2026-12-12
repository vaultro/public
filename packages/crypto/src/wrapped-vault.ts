/**
 * Wrapped Vault Cryptography — KEK -> DEK -> dados.
 * A DEK nunca existe como bytes brutos em memória JS.
 * Storage, Argon2 e logger são injetados; o pacote não conhece o app.
 */
import { AES_GCM_IV_BYTES, joinAesGcmCiphertext, splitAesGcmCiphertext } from './aes';
import { selectAdaptiveArgon2Params } from './argon2';
import type { Argon2Facade } from './argon2';
import type { Argon2Profile, CryptoLogger, KekStorage, StoredArgon2KekParams } from './ports';

type KekKdfMode = 'argon2id-v2-strict';

interface WrappedVaultKdf {
  algorithm: KekKdfMode;
  salt: number[];
  iterations: number;
  memorySize: number;
  parallelism: number;
  profile: Argon2Profile;
}

export interface WrappedEncryptedVault {
  ciphertext: number[];
  iv: number[];
  authTag: number[];
  wrappedDEK: number[];
  kdf?: WrappedVaultKdf;
}

export interface WrappedVaultDeps {
  argon2: Pick<Argon2Facade, 'deriveKeyFromPassword'>;
  storage: KekStorage;
  logger?: CryptoLogger;
}

export class WrappedVaultCrypto<TData = Record<string, unknown>> {
  constructor(private readonly deps: WrappedVaultDeps) {}

  private get logger(): CryptoLogger {
    return this.deps.logger ?? { info: () => {}, success: () => {} };
  }

  async createWrappedVault(password: string, data: TData): Promise<WrappedEncryptedVault> {
    this.logger.info('Creating vault with key wrapping');

    const salt = crypto.getRandomValues(new Uint8Array(32));
    const adaptive = selectAdaptiveArgon2Params();
    const kdfParams: StoredArgon2KekParams = {
      iterations: adaptive.iterations,
      memorySize: adaptive.memorySize,
      parallelism: adaptive.parallelism,
      profile: adaptive.profile,
    };

    const kek = await this.deriveKEKArgon2(password, { salt, params: kdfParams, persist: true });
    const dek = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt'],
    );

    const encrypted = await this.encryptWithDEK(data, dek);
    const wrappedDEK = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-KW' });
    this.logger.success('Vault created with wrapped DEK');

    return {
      ...encrypted,
      wrappedDEK: Array.from(new Uint8Array(wrappedDEK)),
      kdf: {
        algorithm: 'argon2id-v2-strict',
        salt: Array.from(salt),
        iterations: kdfParams.iterations,
        memorySize: kdfParams.memorySize,
        parallelism: kdfParams.parallelism,
        profile: kdfParams.profile,
      },
    };
  }

  async unlockWrappedVault(password: string, vault: WrappedEncryptedVault): Promise<TData> {
    this.logger.info('Unlocking vault');
    const kek = await this.deriveKEKArgon2(password, vault.kdf ? { embedded: vault.kdf } : {});
    const dek = await crypto.subtle.unwrapKey(
      'raw',
      new Uint8Array(vault.wrappedDEK),
      kek,
      { name: 'AES-KW' },
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const data = await this.decryptWithDEK(vault, dek);
    this.logger.success('Vault unlocked');
    return data;
  }

  private async deriveKEKArgon2(
    password: string,
    options: { salt?: Uint8Array; params?: StoredArgon2KekParams; embedded?: WrappedVaultKdf; persist?: boolean } = {},
  ): Promise<CryptoKey> {
    let salt: Uint8Array;
    let params: StoredArgon2KekParams;
    let shouldPersist = options.persist === true;

    if (options.embedded) {
      salt = Uint8Array.from(options.embedded.salt || []);
      params = {
        iterations: Number(options.embedded.iterations),
        memorySize: Number(options.embedded.memorySize),
        parallelism: Number(options.embedded.parallelism),
        profile: options.embedded.profile || 'balanced',
      };
      if (
        salt.length < 16 ||
        salt.length > 64 ||
        !Number.isInteger(params.iterations) ||
        params.iterations < 1 ||
        params.iterations > 10 ||
        !Number.isInteger(params.memorySize) ||
        params.memorySize < 8_192 ||
        params.memorySize > 1_048_576 ||
        !Number.isInteger(params.parallelism) ||
        params.parallelism < 1 ||
        params.parallelism > 8
      ) {
        throw new Error('Invalid vault KDF parameters');
      }
    } else if (options.salt && options.params) {
      salt = options.salt;
      params = options.params;
    } else {
      const stored = await this.deps.storage.get(['vaultro_kek_salt', 'vaultro_kek_argon2_params']);
      if (stored.vaultro_kek_salt) salt = new Uint8Array(stored.vaultro_kek_salt);
      else salt = crypto.getRandomValues(new Uint8Array(32));

      const storedParams = stored.vaultro_kek_argon2_params as StoredArgon2KekParams | undefined;
      const adaptive = selectAdaptiveArgon2Params();
      params = storedParams || {
        iterations: adaptive.iterations,
        memorySize: adaptive.memorySize,
        parallelism: adaptive.parallelism,
        profile: adaptive.profile,
      };
      shouldPersist = shouldPersist || !stored.vaultro_kek_kdf || !storedParams;
    }

    const derived = await this.deps.argon2.deriveKeyFromPassword({
      password,
      salt,
      iterations: params.iterations,
      memorySize: params.memorySize,
      parallelism: params.parallelism,
      hashLength: 32,
    });

    try {
      const key = await crypto.subtle.importKey('raw', derived as BufferSource, { name: 'AES-KW', length: 256 }, false, [
        'wrapKey',
        'unwrapKey',
      ]);
      if (shouldPersist) {
        await this.deps.storage.set({
          vaultro_kek_salt: Array.from(salt),
          vaultro_kek_kdf: 'argon2id-v2-strict' as KekKdfMode,
          vaultro_kek_argon2_params: params,
        });
      }
      return key;
    } finally {
      derived.fill(0);
    }
  }

  private async encryptWithDEK(
    data: TData,
    dek: CryptoKey,
  ): Promise<{ ciphertext: number[]; iv: number[]; authTag: number[] }> {
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, plaintext);
    const bytes = new Uint8Array(ciphertext);
    const split = splitAesGcmCiphertext(bytes);
    return {
      ciphertext: Array.from(split.ciphertext),
      iv: Array.from(iv),
      authTag: Array.from(split.authTag),
    };
  }

  private async decryptWithDEK(vault: WrappedEncryptedVault, dek: CryptoKey): Promise<TData> {
    const iv = new Uint8Array(vault.iv);
    const combined = joinAesGcmCiphertext(new Uint8Array(vault.ciphertext), new Uint8Array(vault.authTag));
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, dek, combined);
    return JSON.parse(new TextDecoder().decode(plaintext)) as TData;
  }
}
