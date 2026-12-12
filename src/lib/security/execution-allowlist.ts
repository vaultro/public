/**
 * Execution target allowlist for direct swap/bridge execution.
 *
 * The aggregator quote (swap) and the bridge transaction request (bridge) both
 * control the address that receives the user's token approval and the final
 * calldata. Before signing, the target must be:
 *
 * 1. a known executor for the active chain;
 * 2. a deployed contract (EOAs and empty accounts are rejected);
 * 3. not an EIP-7702 delegation designator;
 * 4. bound to the chain reported by the quote/route.
 *
 * This is defense-in-depth on top of the on-chain VaultroRouter allowlist.
 * Unknown targets fail closed instead of receiving an unbounded approval.
 */

import { getAddress, isAddress, type Address, type PublicClient } from 'viem';

export type ExecutionKind = 'swap' | 'bridge';

const ONECINCH_V6 = '0x111111125421cA6dc452d289314280a0f8842A65';
const ONECINCH_V5 = '0x1111111254EEB25477B68fb85Ed929f73A960582';
const ZEROX_ALLOWANCE_HOLDER = '0x0000000000001fF3684f28c67538d4D072C22734';
const ZEROX_EXCHANGE_PROXY = '0xDef1C0ded9bec7F1a1670819833240f027b25EfF';
const PARASWAP_AUGUSTUS_V6 = '0x6A000F20005980200259B80c5102003040001068';
const PARASWAP_AUGUSTUS_V5 = '0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57';
const LIFI_DIAMOND = '0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE';
const SOCKET_GATEWAY = '0x3a23F943181408EAC424116Af7b7790c94Cb97a5';
const RANGO_DIAMOND = '0x69470D6970Cd2A006b84B1d4d70179c892cFCE01';

const AGGREGATOR_EXECUTORS: readonly Address[] = [
  ONECINCH_V6,
  ONECINCH_V5,
  ZEROX_ALLOWANCE_HOLDER,
  ZEROX_EXCHANGE_PROXY,
  PARASWAP_AUGUSTUS_V6,
  PARASWAP_AUGUSTUS_V5,
];

const BRIDGE_EXECUTORS: readonly Address[] = [LIFI_DIAMOND, SOCKET_GATEWAY, RANGO_DIAMOND];

const DEX_ROUTERS_BY_CHAIN: Record<number, readonly Address[]> = {
  1: [
    '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
    '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    '0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F',
  ],
  56: ['0x10ED43C718714eb63d5aA57B78B54704E256024E', '0x1b81D678ffb9C0263b24A97847620C99d213eB14'],
  137: [
    '0xa5E0829CaCEd8fFDD4De3c43696c57F7D7A678ff',
    '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    '0x1b02dA8Cb0d097eB8D57A175b88c7D8b47997506',
  ],
  42161: [
    '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    '0xc873fEcbd354f5A56E00E710B90EF4201db2448d',
    '0x1b02dA8Cb0d097eB8D57A175b88c7D8b47997506',
  ],
  10: ['0xa062aE39922c0eD3534b46c05Fcc763b6d9daCfE', '0xE592427A0AEce92De3Edee1F18E0157C05861564'],
  8453: ['0x940181300A094c3C0e099688BEf6C1f6187740eE', '0x2626664c2602339C2448ca623087268800539162'],
  43114: ['0x60aE616a2471F3da0a87640fB24E0cf38966AcEF', '0xE54Ca86531E17Ef3616d22Ca28b0D458b6C89106'],
  // Testnet: the same deterministic aggregator deployments. DEX routers from
  // the production list are not assumed to exist on Sepolia.
  11155111: [...AGGREGATOR_EXECUTORS],
};

const SUPPORTED_CHAINS = new Set<number>([
  ...Object.keys(DEX_ROUTERS_BY_CHAIN).map(Number),
  1, 56, 137, 42161, 10, 8453, 43114,
]);

function uniqueAddresses(addresses: readonly string[]): readonly Address[] {
  const seen = new Set<string>();
  const result: Address[] = [];

  for (const address of addresses) {
    if (!isAddress(address)) continue;
    const checksummed = getAddress(address);
    const key = checksummed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(checksummed);
  }

  return result;
}

const SWAP_ALLOWLIST: Record<number, readonly Address[]> = Object.fromEntries(
  [...SUPPORTED_CHAINS].map((chainId) => [
    chainId,
    uniqueAddresses([...AGGREGATOR_EXECUTORS, ...(DEX_ROUTERS_BY_CHAIN[chainId] ?? [])]),
  ]),
);

const BRIDGE_ALLOWLIST: Record<number, readonly Address[]> = Object.fromEntries(
  [...SUPPORTED_CHAINS].map((chainId) => [chainId, uniqueAddresses(BRIDGE_EXECUTORS)]),
);

export function isSupportedExecutionChain(chainId: number): boolean {
  return SUPPORTED_CHAINS.has(chainId);
}

export function getExecutionAllowlist(
  kind: ExecutionKind,
  chainId: number,
): readonly Address[] {
  if (!Number.isSafeInteger(chainId) || chainId <= 0) return [];
  return kind === 'swap' ? (SWAP_ALLOWLIST[chainId] ?? []) : (BRIDGE_ALLOWLIST[chainId] ?? []);
}

export function isAllowedExecutionTarget(kind: ExecutionKind, chainId: number, target: string): boolean {
  if (!isAddress(target)) return false;
  const normalized = target.toLowerCase();
  return getExecutionAllowlist(kind, chainId).some((allowed) => allowed.toLowerCase() === normalized);
}

function assertReportedChainId(chainId: number, reported?: number | string | bigint | null): void {
  if (reported === undefined || reported === null || reported === '') return;

  let parsed: number;
  try {
    parsed = typeof reported === 'number' ? reported : Number(BigInt(String(reported)));
  } catch {
    throw new Error(`[Security] Invalid chain id reported by quote: ${String(reported)}`);
  }

  if (!Number.isSafeInteger(parsed) || parsed !== chainId) {
    throw new Error(`[Security] Quote chain mismatch: expected ${chainId}, received ${String(reported)}`);
  }
}

export interface ExecutionTargetCheck {
  kind: ExecutionKind;
  chainId: number;
  target: string;
  reportedChainId?: number | string | bigint | null;
  publicClient: Pick<PublicClient, 'getBytecode'>;
}

/**
 * Validates a swap/bridge execution target before any approval or signature.
 * @returns The checksummed target address.
 */
export async function assertAllowedExecutionTarget({
  kind,
  chainId,
  target,
  reportedChainId,
  publicClient,
}: ExecutionTargetCheck): Promise<Address> {
  assertReportedChainId(chainId, reportedChainId);

  if (!isSupportedExecutionChain(chainId)) {
    throw new Error(`[Security] Chain ${chainId} is not enabled for ${kind} execution`);
  }

  if (!isAddress(target)) {
    throw new Error(`[Security] Invalid ${kind} target address: ${target}`);
  }

  const checksummed = getAddress(target);
  if (!isAllowedExecutionTarget(kind, chainId, checksummed)) {
    throw new Error(
      `[Security] Blocked ${kind} target ${checksummed}: not an approved executor for chain ${chainId}`,
    );
  }

  const bytecode = await publicClient.getBytecode({ address: checksummed });
  if (!bytecode || bytecode === '0x') {
    throw new Error(`[Security] Blocked ${kind} target ${checksummed}: address has no contract code`);
  }

  // EIP-7702 delegation designators are EOAs with attached code; never approve them.
  if (bytecode.startsWith('0xef0100')) {
    throw new Error(`[Security] Blocked ${kind} target ${checksummed}: EIP-7702 delegation designator`);
  }

  return checksummed;
}

/**
 * Returns the exact allowance required for an execution. Infinite approvals are
 * never produced by the wallet; callers must pass the quoted input amount.
 */
export function getExactApprovalAmount(amount: bigint): bigint {
  if (amount <= 0n) {
    throw new Error('[Security] Refusing to approve a non-positive amount');
  }
  return amount;
}

/** @internal Exposed for unit tests only. */
export const __testing = {
  AGGREGATOR_EXECUTORS,
  BRIDGE_EXECUTORS,
  DEX_ROUTERS_BY_CHAIN,
  SWAP_ALLOWLIST,
  BRIDGE_ALLOWLIST,
};
