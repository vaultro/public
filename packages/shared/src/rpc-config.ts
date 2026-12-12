/**
 * Single source of truth for RPC chains, providers, URLs, MEV endpoints,
 * fallbacks, the JSON-RPC method allowlist and a small concurrency helper.
 *
 * This module is intentionally dependency-free so it can run in Workers,
 * the browser bundle, the recovery portal and the deploy scripts alike.
 * Secrets are never stored here: provider URLs are templates whose
 * `{ALCHEMY_API_KEY}` / `{INFURA_API_KEY}` placeholders are filled at runtime.
 */

export const VAULTRO_RPC_BASE = 'https://rpc.vaultro.com.br';

export type RpcProviderName = 'alchemy' | 'infura' | 'publicnode' | 'vaultro' | 'flashbots' | 'native';

export type RpcSecretKey = 'ALCHEMY_API_KEY' | 'INFURA_API_KEY';

export type RpcProviderKeys = Partial<Record<RpcSecretKey, string>>;

export interface RpcEndpointConfig {
  provider: RpcProviderName;
  /** URL or URL template (may contain `{ALCHEMY_API_KEY}` / `{INFURA_API_KEY}`). */
  url: string;
}

export interface RpcChainConfig {
  /** Canonical hex chain id used by JSON-RPC and by every Vaultro worker. */
  chainId: string;
  chainIdDecimal: number;
  name: string;
  alchemy: string;
  infura: string;
  publicnode: string;
  /** Chain-operated / neutral public endpoints used by deploy flows. */
  nativeFallbacks: readonly string[];
  /** Private orderflow endpoints (write-only, never used for reads). */
  mev: readonly string[];
}

/**
 * Provider order matches the gateway health ranking priority:
 * alchemy -> infura -> publicnode.
 */
export const RPC_CHAINS: Readonly<Record<string, RpcChainConfig>> = {
  '0x1': {
    chainId: '0x1',
    chainIdDecimal: 1,
    name: 'ethereum',
    alchemy: 'https://eth-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://ethereum-rpc.publicnode.com',
    nativeFallbacks: ['https://cloudflare-eth.com'],
    mev: ['https://rpc.flashbots.net'],
  },
  '0xaa36a7': {
    chainId: '0xaa36a7',
    chainIdDecimal: 11155111,
    name: 'sepolia',
    alchemy: 'https://eth-sepolia.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://sepolia.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://ethereum-sepolia-rpc.publicnode.com',
    nativeFallbacks: [],
    mev: [],
  },
  '0x38': {
    chainId: '0x38',
    chainIdDecimal: 56,
    name: 'bsc',
    alchemy: 'https://bnb-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://bsc-mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://bsc-rpc.publicnode.com',
    nativeFallbacks: ['https://bsc-dataseed.bnbchain.org'],
    mev: [],
  },
  '0x2105': {
    chainId: '0x2105',
    chainIdDecimal: 8453,
    name: 'base',
    alchemy: 'https://base-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://base-mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://base-rpc.publicnode.com',
    nativeFallbacks: ['https://mainnet.base.org'],
    mev: [],
  },
  '0xa4b1': {
    chainId: '0xa4b1',
    chainIdDecimal: 42161,
    name: 'arbitrum',
    alchemy: 'https://arb-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://arb-mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://arbitrum-one-rpc.publicnode.com',
    nativeFallbacks: ['https://arb1.arbitrum.io/rpc'],
    mev: [],
  },
  '0x89': {
    chainId: '0x89',
    chainIdDecimal: 137,
    name: 'polygon',
    alchemy: 'https://polygon-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://polygon-mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://polygon-bor-rpc.publicnode.com',
    nativeFallbacks: ['https://polygon.drpc.org'],
    mev: [],
  },
  '0xa86a': {
    chainId: '0xa86a',
    chainIdDecimal: 43114,
    name: 'avalanche',
    alchemy: 'https://avax-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://avalanche-mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://avalanche-c-chain-rpc.publicnode.com',
    nativeFallbacks: ['https://api.avax.network/ext/bc/C/rpc'],
    mev: [],
  },
  '0xa': {
    chainId: '0xa',
    chainIdDecimal: 10,
    name: 'optimism',
    alchemy: 'https://opt-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
    infura: 'https://optimism-mainnet.infura.io/v3/{INFURA_API_KEY}',
    publicnode: 'https://optimism-rpc.publicnode.com',
    nativeFallbacks: ['https://mainnet.optimism.io'],
    mev: [],
  },
};

export const SUPPORTED_CHAIN_IDS: readonly string[] = Object.keys(RPC_CHAINS);

const SECRET_PLACEHOLDER = /\{(ALCHEMY_API_KEY|INFURA_API_KEY)\}/g;

/** Fills provider key placeholders. Missing keys become empty strings (never secrets). */
export function resolveRpcUrl(template: string, keys: RpcProviderKeys = {}): string {
  return template.replace(SECRET_PLACEHOLDER, (_match, key: RpcSecretKey) => keys[key] ?? '');
}

export function getChainConfig(chainId: string): RpcChainConfig | undefined {
  return RPC_CHAINS[chainId];
}

export function toHexChainId(chainId: number | string): string | null {
  const decimal = typeof chainId === 'number' ? chainId : Number(chainId);
  if (!Number.isInteger(decimal) || decimal <= 0) return null;
  const hex = `0x${decimal.toString(16)}`;
  return RPC_CHAINS[hex] ? hex : null;
}

export function toDecimalChainId(chainId: string): number | null {
  return RPC_CHAINS[chainId]?.chainIdDecimal ?? null;
}

export function getVaultroGatewayUrl(chainId: string, base: string = VAULTRO_RPC_BASE): string {
  return `${base.replace(/\/+$/, '')}/${chainId}`;
}

/** The gateway's provider pool: alchemy, infura, publicnode (health ranked). */
export function getGatewayRpcUrls(chainId: string, keys: RpcProviderKeys = {}): string[] {
  const chain = RPC_CHAINS[chainId];
  if (!chain) return [];
  return [chain.alchemy, chain.infura, chain.publicnode].map((template) => resolveRpcUrl(template, keys));
}

export function getGatewayEndpoints(chainId: string): RpcEndpointConfig[] {
  const chain = RPC_CHAINS[chainId];
  if (!chain) return [];
  return [
    { provider: 'alchemy', url: chain.alchemy },
    { provider: 'infura', url: chain.infura },
    { provider: 'publicnode', url: chain.publicnode },
  ];
}

/** Stable provider label derived from a resolved URL (no credentials leaked). */
export function getRpcProviderName(url: string): RpcProviderName {
  const value = url.toLowerCase();
  if (value.includes('alchemy')) return 'alchemy';
  if (value.includes('infura')) return 'infura';
  if (value.includes('flashbots')) return 'flashbots';
  if (value.includes('vaultro.com.br') || value.includes('127.0.0.1:8787')) return 'vaultro';
  if (value.includes('publicnode')) return 'publicnode';
  return 'native';
}

/** App clients: private gateway first, direct PublicNode fallback (reversed in dev). */
export function getAppRpcUrls(
  chainId: string,
  options: { gatewayBase?: string; preferPublicFirst?: boolean } = {},
): string[] {
  const chain = RPC_CHAINS[chainId];
  if (!chain) return [];
  const gateway = getVaultroGatewayUrl(chainId, options.gatewayBase ?? VAULTRO_RPC_BASE);
  return options.preferPublicFirst ? [chain.publicnode, gateway] : [gateway, chain.publicnode];
}

/** Registry verifies payments through the authenticated gateway, then PublicNode. */
export function getRegistryRpcUrls(chainId: string, gatewayBase: string = VAULTRO_RPC_BASE): string[] {
  const chain = RPC_CHAINS[chainId];
  if (!chain) return [];
  return [getVaultroGatewayUrl(chainId, gatewayBase), chain.publicnode];
}

/** Public recovery portal: no Vaultro auth headers available. */
export function getRecoveryRpcUrls(chainId: string): string[] {
  const chain = RPC_CHAINS[chainId];
  return chain ? [chain.publicnode] : [];
}

/** Deployments prefer neutral/chain endpoints and keep the gateway as last resort. */
export function getDeploymentRpcUrls(chainId: string): string[] {
  const chain = RPC_CHAINS[chainId];
  if (!chain) return [];
  return [...new Set([chain.publicnode, ...chain.nativeFallbacks, getVaultroGatewayUrl(chainId)])];
}

export function getMevRpcUrls(chainId: string): string[] {
  return [...(RPC_CHAINS[chainId]?.mev ?? [])];
}

/**
 * The single JSON-RPC method allowlist. The gateway enforces it on inbound
 * requests; the extension provider should derive its read-only subset from it.
 */
export const METHOD_ALLOWLIST: ReadonlySet<string> = new Set([
  'eth_blockNumber',
  'eth_call',
  'eth_chainId',
  'eth_estimateGas',
  'eth_feeHistory',
  'eth_gasPrice',
  'eth_getBalance',
  'eth_getBlockByHash',
  'eth_getBlockByNumber',
  'eth_getBlockReceipts',
  'eth_getBlockTransactionCountByHash',
  'eth_getBlockTransactionCountByNumber',
  'eth_getCode',
  'eth_getLogs',
  'eth_getProof',
  'eth_getStorageAt',
  'eth_getTransactionByBlockHashAndIndex',
  'eth_getTransactionByBlockNumberAndIndex',
  'eth_getTransactionByHash',
  'eth_getTransactionCount',
  'eth_getTransactionReceipt',
  'eth_maxPriorityFeePerGas',
  'eth_sendRawTransaction',
  'eth_syncing',
  'net_version',
  'web3_clientVersion',
]);

export const RPC_WRITE_METHODS: ReadonlySet<string> = new Set(['eth_sendRawTransaction']);

export const RPC_COST_SENSITIVE_METHODS: ReadonlySet<string> = new Set([
  'eth_gasPrice',
  'eth_maxPriorityFeePerGas',
  'eth_estimateGas',
]);

/** Extension-facing read subset (never includes signing or writes). */
export const RPC_READ_METHODS: ReadonlySet<string> = new Set(
  [...METHOD_ALLOWLIST].filter((method) => !RPC_WRITE_METHODS.has(method)),
);

export function isAllowedRpcMethod(method: unknown): method is string {
  return typeof method === 'string' && METHOD_ALLOWLIST.has(method);
}

export function isWriteRpcMethod(method: string): boolean {
  return RPC_WRITE_METHODS.has(method);
}

/**
 * POSTs are safe to retry only when the JSON-RPC payload is a read: the same
 * request always produces the same state. Signed `eth_sendRawTransaction`
 * payloads are idempotent by hash too, but a retry can surface "already known"
 * to the caller, so writes keep `retries: 0` and use provider failover only.
 */
export function isIdempotentRpcMethod(method: string): boolean {
  return METHOD_ALLOWLIST.has(method) && !RPC_WRITE_METHODS.has(method);
}

export type RpcQueryStrategy = 'write' | 'quorum' | 'hedge';

/** Pure strategy selector shared by the gateway and its unit tests. */
export function selectRpcStrategy(method: string, _params: readonly unknown[] = []): RpcQueryStrategy {
  if (isWriteRpcMethod(method)) return 'write';
  if (RPC_COST_SENSITIVE_METHODS.has(method)) return 'quorum';
  return 'hedge';
}

/**
 * Runs `mapper` with at most `limit` concurrent tasks while preserving input
 * order. Rejects like `Promise.all` when any task rejects.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  mapper: (item: T, index: number) => R | Promise<R>,
  limit = 6,
): Promise<R[]> {
  if (items.length === 0) return [];
  const size = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const workers = Array.from({ length: size }, async () => {
    for (;;) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await mapper(items[index], index);
    }
  });

  await Promise.all(workers);
  return results;
}
