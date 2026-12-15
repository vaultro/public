/** E13: finite-approval guard and classification helpers. */

export const MAX_FINITE_APPROVAL = 1n << 255n;
export const MAX_UINT256 = (1n << 256n) - 1n;

export type ApprovalRisk = 'none' | 'bounded' | 'large' | 'infinite';

export function assertFiniteApproval(amount: bigint): void {
  if (amount > MAX_FINITE_APPROVAL) {
    throw new Error('Infinite or oversized approval is not allowed');
  }
}

export function classifyApproval(amount: bigint | string): ApprovalRisk {
  const value = typeof amount === 'bigint' ? amount : BigInt(amount || 0);
  if (value === 0n) return 'none';
  if (value === MAX_UINT256) return 'infinite';
  // The application guard caps approvals at 2^255, but that amount is still
  // economically unbounded for any realistic ERC-20 supply. Keep the signed
  // value unchanged; only classify it with a warning that reflects its risk.
  if (value >= MAX_FINITE_APPROVAL) return 'large';
  return 'bounded';
}

export interface ApprovalRow {
  tokenAddress: string;
  symbol: string;
  spender: string;
  amount: bigint;
  risk: ApprovalRisk;
}

export function buildApprovalRows(
  entries: Array<{ tokenAddress: string; symbol: string; spender: string; amount: bigint | string }>,
): ApprovalRow[] {
  return entries
    .map((entry) => ({
      tokenAddress: entry.tokenAddress,
      symbol: entry.symbol,
      spender: entry.spender,
      amount: typeof entry.amount === 'bigint' ? entry.amount : BigInt(entry.amount || 0),
      risk: classifyApproval(entry.amount),
    }))
    .filter((row) => row.risk !== 'none')
    .sort((a, b) => {
      const order: Record<ApprovalRisk, number> = { infinite: 0, large: 1, bounded: 2, none: 3 };
      return order[a.risk] - order[b.risk];
    });
}
