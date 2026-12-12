// Adaptado de https://github.com/choppu/keycard-sdk (MIT, © 2020 Ksenia Balistreri).
import { ctr, unsafe } from '@noble/ciphers/aes.js';

const BLOCK_SIZE = 16;
export const CCM_TAG_LENGTH = 8;
export const CCM_NONCE_LENGTH = 13;
const FLAGS_BYTE = 0x19;
const CTR_FLAGS_Q2 = 0x01;

/** AES-CCM sem AAD, com tag de 8 bytes e nonce de 13 bytes (Secure Channel v2). */
export class AesCcm {
  private readonly expandedKey: Uint32Array;

  constructor(private readonly key: Uint8Array) {
    if (key.byteLength !== 16 && key.byteLength !== 24 && key.byteLength !== 32) {
      throw new Error('[Keycard] AES-CCM: chave deve ter 16, 24 ou 32 bytes');
    }
    this.expandedKey = unsafe.expandKeyLE(key);
  }

  encrypt(plaintext: Uint8Array, nonce: Uint8Array): Uint8Array {
    this.validate(nonce, plaintext.byteLength);
    const { ctrNonce, q } = this.counterBlock(nonce);
    const mac = this.cbcMac(plaintext, nonce, q);
    const stream = new Uint8Array(BLOCK_SIZE + plaintext.byteLength);
    stream.set(mac, 0);
    stream.set(plaintext, BLOCK_SIZE);
    const encrypted = ctr(this.key, ctrNonce).encrypt(stream);
    const result = new Uint8Array(plaintext.byteLength + CCM_TAG_LENGTH);
    result.set(encrypted.subarray(BLOCK_SIZE), 0);
    result.set(encrypted.subarray(0, CCM_TAG_LENGTH), plaintext.byteLength);
    return result;
  }

  decrypt(ciphertext: Uint8Array, nonce: Uint8Array): Uint8Array {
    if (ciphertext.byteLength < CCM_TAG_LENGTH) {
      throw new Error('[Keycard] AES-CCM: ciphertext sem tag');
    }
    const tag = ciphertext.subarray(ciphertext.byteLength - CCM_TAG_LENGTH);
    const body = ciphertext.subarray(0, ciphertext.byteLength - CCM_TAG_LENGTH);
    this.validate(nonce, body.byteLength);
    const { ctrNonce, q } = this.counterBlock(nonce);
    const stream = new Uint8Array(BLOCK_SIZE + body.byteLength);
    stream.set(tag, 0);
    stream.set(body, BLOCK_SIZE);
    const decrypted = ctr(this.key, ctrNonce).decrypt(stream);
    const plaintext = decrypted.subarray(BLOCK_SIZE);
    const expected = decrypted.subarray(0, CCM_TAG_LENGTH);
    const computed = this.cbcMac(plaintext, nonce, q);
    if (!constantTimeEqual(computed, expected)) {
      throw new Error('[Keycard] AES-CCM: autenticação falhou');
    }
    return plaintext;
  }

  private counterBlock(nonce: Uint8Array): { ctrNonce: Uint8Array; q: number } {
    const ctrNonce = new Uint8Array(BLOCK_SIZE);
    ctrNonce[0] = CTR_FLAGS_Q2;
    ctrNonce.set(nonce, 1);
    return { ctrNonce, q: BLOCK_SIZE - 1 - nonce.byteLength };
  }

  private cbcMac(data: Uint8Array, nonce: Uint8Array, q: number): Uint8Array {
    const first = new Uint8Array(BLOCK_SIZE);
    first[0] = FLAGS_BYTE;
    first.set(nonce, 1);
    for (let i = 0; i < q; i++) {
      first[BLOCK_SIZE - q + i] = (data.byteLength >>> (8 * (q - 1 - i))) & 0xff;
    }
    const mac = new Uint8Array(BLOCK_SIZE);
    for (let offset = -BLOCK_SIZE; offset < data.byteLength; offset += BLOCK_SIZE) {
      const block = new Uint8Array(BLOCK_SIZE);
      if (offset < 0) {
        block.set(first, 0);
      } else {
        block.set(data.subarray(offset, Math.min(offset + BLOCK_SIZE, data.byteLength)), 0);
      }
      for (let i = 0; i < BLOCK_SIZE; i++) mac[i] = (mac[i] ?? 0) ^ (block[i] ?? 0);
      unsafe.encryptBlock(this.expandedKey, mac);
    }
    return mac.subarray(0, CCM_TAG_LENGTH);
  }

  private validate(nonce: Uint8Array, length: number): void {
    if (nonce.byteLength !== CCM_NONCE_LENGTH) {
      throw new Error(`[Keycard] AES-CCM: nonce deve ter 13 bytes (${nonce.byteLength})`);
    }
    if (length > 0xffff) {
      throw new Error('[Keycard] AES-CCM: payload acima de 65535 bytes');
    }
  }
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}
