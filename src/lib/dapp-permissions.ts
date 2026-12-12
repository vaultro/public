/**
 * E09: per-dApp permission model.
 *
 * Sessions are scoped by accounts, chains and RPC methods. Grants are denied
 * by default, can expire and can be revoked without touching other origins.
 */

export type PermissionScope = 'accounts' | 'chains' | 'methods';

export interface DappPermissionRequest {
  origin: string;
  accounts?: string[];
  chains?: number[];
  methods?: string[];
  expiresAt?: number;
}

export interface DappPermission {
  origin: string;
  accounts: string[];
  chains: number[];
  methods: string[];
  expiresAt?: number;
}

export type PermissionStore = {
  get(origin: string): Promise<DappPermission | null>;
  set(permission: DappPermission): Promise<void>;
  delete(origin: string): Promise<void>;
};

/** In-memory store for tests and single-isolate consumers. */
export class MemoryPermissionStore implements PermissionStore {
  private readonly permissions = new Map<string, DappPermission>();

  async get(origin: string) {
    return this.permissions.get(origin) ?? null;
  }

  async set(permission: DappPermission) {
    this.permissions.set(permission.origin, permission);
  }

  async delete(origin: string) {
    this.permissions.delete(origin);
  }
}

function normalizeOrigin(origin: string): string {
  const parsed = new URL(origin);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid dApp origin');
  return parsed.origin;
}

export async function grantDappPermissions(
  store: PermissionStore,
  request: DappPermissionRequest,
): Promise<DappPermission> {
  const origin = normalizeOrigin(request.origin);
  if (!request.accounts?.length && !request.chains?.length && !request.methods?.length) {
    throw new Error('At least one scope is required');
  }
  const permission: DappPermission = {
    origin,
    accounts: [...new Set((request.accounts ?? []).map((a) => a.toLowerCase()))],
    chains: [...new Set(request.chains ?? [])],
    methods: [...new Set(request.methods ?? [])],
    expiresAt: request.expiresAt,
  };
  await store.set(permission);
  return permission;
}

export async function revokeDappPermissions(store: PermissionStore, origin: string): Promise<void> {
  await store.delete(normalizeOrigin(origin));
}

export async function hasDappPermission(
  store: PermissionStore,
  origin: string,
  scope: PermissionScope,
  value: string | number,
  now = Date.now(),
): Promise<boolean> {
  const permission = await store.get(normalizeOrigin(origin));
  if (!permission) return false;
  if (permission.expiresAt !== undefined && permission.expiresAt <= now) return false;

  switch (scope) {
    case 'accounts': return permission.accounts.includes(String(value).toLowerCase());
    case 'chains': return permission.chains.includes(Number(value));
    case 'methods': return permission.methods.includes(String(value));
    default: return false;
  }
}
