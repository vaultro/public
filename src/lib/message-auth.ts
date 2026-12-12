/**
 * Internal message authentication.
 *
 * Chrome already authenticates the sender of a `chrome.runtime` message: an
 * external web page cannot reach us (no `externally_connectable`). Keeping an
 * HMAC secret in `chrome.storage.local` therefore added no trust boundary —
 * every internal context could read it — while creating a cleartext secret at
 * rest. Authentication is now based on the sender identity checked by the
 * background worker (`message-schemas.ts`) plus a nonce kept in
 * `chrome.storage.session`, which survives service-worker suspension.
 */

import { createScopedLogger } from '@/lib/dev-logger';
import { createCryptoId } from '@/lib/security/provider-request-policy';

const LEGACY_SECRET_KEY = 'vaultro_extension_secret';
const REPLAY_STORAGE_KEY = 'vaultro_message_nonces';
const MESSAGE_EXPIRY_MS = 60_000;
const MAX_TRACKED_MESSAGES = 500;

const logger = createScopedLogger('LIB', 'MessageAuth');

export interface AuthMessage {
  id: string;
  type: string;
  timestamp: number;
  origin: string;
  [key: string]: unknown;
}

/**
 * Build a well-formed internal message synchronously.
 *
 * The background Zod schema requires `id` + `timestamp` on EVERY message, so
 * callers must never hand-craft `{ type: '...' }` literals. This helper is the
 * single place that adds the envelope.
 */
export function createInternalMessage<T extends Record<string, unknown> & { type: string }>(
  payload: T,
  origin = 'popup',
): AuthMessage & T {
  return {
    ...payload,
    id: createCryptoId(),
    timestamp: Date.now(),
    origin,
  };
}

export interface ReplayEntry {
  id: string;
  expiresAt: number;
}

/** Drop expired entries and cap the bucket; pure so it can be tested directly. */
export function pruneReplayEntries(entries: readonly ReplayEntry[], now: number, max = MAX_TRACKED_MESSAGES): ReplayEntry[] {
  const fresh = entries.filter((entry) => Boolean(entry) && typeof entry.id === 'string' && entry.expiresAt > now);
  return fresh.length > max ? fresh.slice(fresh.length - max) : fresh;
}

/** Remove the obsolete cleartext HMAC secret if an older install left one. */
export async function initializeMessageAuth(): Promise<void> {
  try {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return;
    await chrome.storage.local.remove(LEGACY_SECRET_KEY);
    const bucket = await chrome.storage.session?.get(REPLAY_STORAGE_KEY);
    if (!bucket?.[REPLAY_STORAGE_KEY]) {
      await chrome.storage.session?.set({ [REPLAY_STORAGE_KEY]: [] });
    }
  } catch (error) {
    logger.error('Failed to initialize message auth storage', error);
  }
}

/** Serialise read/modify/write of the session bucket inside one worker. */
let replayQueue: Promise<unknown> = Promise.resolve();
function withReplayLock<T>(task: () => Promise<T>): Promise<T> {
  const result = replayQueue.then(task, task);
  replayQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

const memoryNonces = new Set<string>();

/**
 * Atomically claim a message id. Returns true when it was already seen.
 * `chrome.storage.session` persists across service-worker suspensions, unlike
 * an in-memory Set; the in-memory bucket is only a last-resort fallback.
 */
export async function isMessageReplayed(messageId: string): Promise<boolean> {
  const session = typeof chrome !== 'undefined' ? chrome.storage?.session : undefined;

  if (!session) {
    if (memoryNonces.has(messageId)) return true;
    memoryNonces.add(messageId);
    if (memoryNonces.size > MAX_TRACKED_MESSAGES) {
      const oldest = memoryNonces.values().next().value;
      if (oldest) memoryNonces.delete(oldest);
    }
    return false;
  }

  return withReplayLock(async () => {
    const now = Date.now();
    const stored = await session.get(REPLAY_STORAGE_KEY);
    const entries = pruneReplayEntries(
      Array.isArray(stored?.[REPLAY_STORAGE_KEY]) ? (stored[REPLAY_STORAGE_KEY] as ReplayEntry[]) : [],
      now,
    );

    if (entries.some((entry) => entry.id === messageId)) return true;

    entries.push({ id: messageId, expiresAt: now + MESSAGE_EXPIRY_MS });
    await session.set({ [REPLAY_STORAGE_KEY]: entries });
    return false;
  });
}
