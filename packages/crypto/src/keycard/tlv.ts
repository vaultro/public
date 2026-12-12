// Adaptado de https://github.com/choppu/keycard-sdk (MIT, © 2020 Ksenia Balistreri).
/** Leitor BER-TLV minimalista, suficiente para as respostas do applet Keycard. */
export class BerTlv {
  private position = 0;

  constructor(private readonly buffer: Uint8Array) {}

  enterConstructed(expectedTag: number): number {
    this.checkTag(expectedTag, this.readTag());
    return this.readLength();
  }

  readPrimitive(expectedTag: number): Uint8Array {
    this.checkTag(expectedTag, this.readTag());
    const length = this.readLength();
    if (length > this.buffer.byteLength - this.position) {
      throw new Error('[Keycard] TLV truncado');
    }
    const value = this.buffer.subarray(this.position, this.position + length);
    this.position += length;
    return value;
  }

  readInt(): number {
    const value = this.readPrimitive(0x02);
    if (value.byteLength < 1 || value.byteLength > 4) {
      throw new Error(`[Keycard] inteiro TLV de ${value.byteLength} bytes não suportado`);
    }
    let result = 0;
    for (const byte of value) result = (result << 8) | byte;
    return result;
  }

  nextTagIs(expectedTag: number): boolean {
    if (this.position >= this.buffer.byteLength) return false;
    const next = this.buffer[this.position];
    return next === expectedTag;
  }

  peekUnread(): Uint8Array {
    return this.buffer.subarray(this.position);
  }

  private readTag(): number {
    if (this.position >= this.buffer.byteLength) throw new Error('[Keycard] TLV sem tag');
    return this.buffer[this.position++]!;
  }

  private readLength(): number {
    const first = this.buffer[this.position++];
    if (first === undefined) throw new Error('[Keycard] TLV sem comprimento');
    if (first === 0x81) {
      const length = this.buffer[this.position++];
      if (length === undefined) throw new Error('[Keycard] TLV 0x81 sem comprimento');
      return length;
    }
    return first;
  }

  private checkTag(expected: number, actual: number): void {
    if (expected !== actual) {
      this.position = Math.max(0, this.position - 1);
      throw new Error(`[Keycard] tag esperada 0x${expected.toString(16)}, recebida 0x${actual.toString(16)}`);
    }
  }
}
