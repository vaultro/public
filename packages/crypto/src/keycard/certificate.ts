// Adaptado de https://github.com/choppu/keycard-sdk (MIT, © 2020 Ksenia Balistreri).
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { fromHex } from '../utils.js';
import { constantTimeEqual } from './aes-ccm.js';

export const TLV_CERTIFICATE = 0x8a;

/** Âncoras públicas de CA publicadas pela Keycard (chaves comprimidas secp256k1). */
export const KEYCARD_CA_ANCHORS: readonly string[] = [
  '029a9b9ee1e7a71bdf45b3f9c58c99866ff1294d2c1e304e228a86e10c3343501c',
  '025877220aaae6e54a6f974602d5995c0fe24a3ea7ddabd8644bec795b9da00743',
];

export interface ParsedCertificate {
  /** Chave pública de identidade do cartão, comprimida (33 bytes). */
  identPub: Uint8Array;
  /** Chave pública da CA recuperada do certificado, comprimida (33 bytes). */
  caPub: Uint8Array;
  raw: Uint8Array;
}

/** Converte assinatura DER (SEQUENCE de dois INTEGERs) para compacta r||s. */
export function derToCompact(der: Uint8Array): Uint8Array {
  let pos = 0;
  if (der[pos++] !== 0x30) throw new Error('[Keycard] assinatura DER inválida');
  const total = der[pos++] ?? 0;
  if (total > der.byteLength - pos) throw new Error('[Keycard] assinatura DER truncada');
  const readInt = (): Uint8Array => {
    if (der[pos++] !== 0x02) throw new Error('[Keycard] INTEGER DER esperado');
    const length = der[pos++] ?? 0;
    if (length > der.byteLength - pos) throw new Error('[Keycard] INTEGER DER truncado');
    let value = der.subarray(pos, pos + length);
    pos += length;
    while (value.byteLength > 1 && value[0] === 0) value = value.subarray(1);
    return value;
  };
  const r = readInt();
  const s = readInt();
  if (r.byteLength > 32 || s.byteLength > 32) throw new Error('[Keycard] r/s DER fora do intervalo');
  const compact = new Uint8Array(64);
  compact.set(r, 32 - r.byteLength);
  compact.set(s, 64 - s.byteLength);
  return compact;
}

export function parseCertificate(certificate: Uint8Array): ParsedCertificate {
  if (certificate.byteLength !== 98) {
    throw new Error(`[Keycard] certificado deve ter 98 bytes (${certificate.byteLength})`);
  }
  const identPub = certificate.subarray(0, 33);
  const r = certificate.subarray(33, 65);
  const s = certificate.subarray(65, 97);
  const recId = certificate[97]!;
  const recovered = secp256k1.recoverPublicKey(
    new Uint8Array([recId, ...r, ...s]),
    sha256(identPub),
    { prehash: false },
  );
  return { identPub, caPub: recovered, raw: certificate };
}

/** Valida o certificado do cartão contra as âncoras conhecidas. */
export function verifyCertificate(certificate: Uint8Array): ParsedCertificate {
  const parsed = parseCertificate(certificate);
  const trusted = KEYCARD_CA_ANCHORS.some((anchor) => constantTimeEqual(fromHex(anchor), parsed.caPub));
  if (!trusted) throw new Error('[Keycard] certificado de cartão não confiável');
  return parsed;
}

/** Verifica a prova de posse da chave de identidade feita no OPEN SECURE CHANNEL. */
export function verifyCardHandshakeSignature(
  identPub: Uint8Array,
  transcript: Uint8Array,
  derSignature: Uint8Array,
): boolean {
  return secp256k1.verify(derToCompact(derSignature), sha256(transcript), identPub, {
    prehash: false,
    lowS: false,
  });
}
