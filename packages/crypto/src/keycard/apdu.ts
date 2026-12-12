import type { ApduResponse } from './types.js';

export function commandApdu(cla: number, ins: number, p1: number, p2: number, data: Uint8Array = new Uint8Array()): Uint8Array {
  const command = new Uint8Array(data.byteLength + 5);
  command.set([cla & 0xff, ins & 0xff, p1 & 0xff, p2 & 0xff, data.byteLength & 0xff]);
  command.set(data, 5);
  return command;
}

export function parseApduResponse(raw: Uint8Array): ApduResponse {
  if (raw.byteLength < 2) throw new Error('[Keycard] resposta APDU sem SW');
  return {
    data: raw.subarray(0, raw.byteLength - 2),
    sw: (raw[raw.byteLength - 2]! << 8) | raw[raw.byteLength - 1]!,
  };
}

export function isSuccess(response: ApduResponse): boolean {
  return response.sw === 0x9000;
}

export function assertSuccess(response: ApduResponse, operation: string): ApduResponse {
  if (!isSuccess(response)) {
    throw new Error(`[Keycard] ${operation} falhou (SW 0x${response.sw.toString(16).padStart(4, '0')})`);
  }
  return response;
}

/** Constrói um template TLV simples usado pelo LOAD KEY. */
export function tlv(tag: number, value: Uint8Array): Uint8Array {
  const result = new Uint8Array(value.byteLength + 2);
  result.set([tag, value.byteLength & 0xff]);
  result.set(value, 2);
  return result;
}
