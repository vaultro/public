/**
 * E05: helpers for hardware-wallet EIP-712 clear signing.
 *
 * Ledger/Trezor can only render a limited subset of EIP-712 types on-device.
 * Anything the device cannot render must be flagged as blind signing so the
 * user is not asked to approve an opaque hash silently.
 */

export const BLIND_SIGNING_WARNING =
  'Blind signing required: this EIP-712 payload contains types the hardware device cannot display. Verify the raw domain and message hash on another trusted device before approving.';

export interface TypedDataLike {
  domain: Record<string, unknown>;
  types: Record<string, Array<{ name: string; type: string }>>;
  primaryType: string;
  message: Record<string, unknown>;
}

export interface ClearSigningEvaluation {
  supported: boolean;
  reasons: string[];
}

const OPAQUE_TYPES = new Set(['bytes', 'bytes[]']);

/** Returns whether the payload can be displayed in full on a hardware device. */
export function evaluateClearSigning(data: TypedDataLike): ClearSigningEvaluation {
  const reasons: string[] = [];
  const primary = data.types[data.primaryType] ?? [];

  for (const field of primary) {
    const type = field.type;
    if (OPAQUE_TYPES.has(type)) {
      reasons.push(`field "${field.name}" is opaque ${type}`);
    } else if (type.endsWith('[]')) {
      reasons.push(`field "${field.name}" is an array (${type})`);
    } else if (data.types[type]) {
      reasons.push(`field "${field.name}" is a nested struct (${type})`);
    }
  }

  if (!data.domain?.name || !data.domain?.chainId) {
    reasons.push('domain is missing name or chainId');
  }

  return { supported: reasons.length === 0, reasons };
}

function shorten(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (!text) return '';
  return text.length > 66 ? `${text.slice(0, 34)}…${text.slice(-20)}` : text;
}

/** Builds a human-readable summary so the wallet UI can mirror what the device shows. */
export function formatTypedDataForDisplay(data: TypedDataLike): string[] {
  const domain = data.domain ?? {};
  const lines = [
    `Domain: ${String(domain.name ?? '?')} ${String(domain.version ?? '')}`.trim(),
    `Chain: ${String(domain.chainId ?? '?')}`,
    `Verifying contract: ${shorten(domain.verifyingContract)}`,
    `Message type: ${data.primaryType}`,
  ];

  for (const field of data.types[data.primaryType] ?? []) {
    lines.push(`${field.name} (${field.type}): ${shorten(data.message?.[field.name])}`);
  }
  return lines;
}
