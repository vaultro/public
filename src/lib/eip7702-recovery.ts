/** EIP-7702 helpers for detecting and clearing a delegated EOA. */

export const EIP7702_DELEGATION_PREFIX = '0xef0100';

export function isDelegatedCode(code: string | null | undefined): boolean {
  return typeof code === 'string' && code.toLowerCase().startsWith(EIP7702_DELEGATION_PREFIX);
}

export function delegateAddressFromCode(code: string | null | undefined): string | null {
  if (!isDelegatedCode(code)) return null;
  const hex = (code as string).slice(2).toLowerCase();
  if (hex.length < 42) return null;
  return `0x${hex.slice(6, 46)}`;
}
