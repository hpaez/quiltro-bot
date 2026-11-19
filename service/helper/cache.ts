import type { CacheEntry } from './types/cache.types';

/** Most results kept at once; the oldest written is forgotten first. */
export const MAX_ENTRIES = 1000;
/** How long a stale result is kept to answer when the reload fails. */
export const STALE_FALLBACK_MS = 60 * 60 * 1000;

const entries = new Map<string, CacheEntry>();
const loading = new Map<string, Promise<unknown>>();

/**
 * Reads a result that may still be used, forgetting it when it is too old.
 *
 * @param key - Name of the cached value.
 * @param now - Current time (milliseconds since 1970).
 * @returns The entry, or `undefined` when there is none or it was forgotten.
 */
function readEntry(key: string, now: number): CacheEntry | undefined {
  const entry = entries.get(key);
  if (entry && entry.forgetAt <= now) {
    entries.delete(key);
    return undefined;
  }
  return entry;
}

/**
 * Stores a result. When the cache is full it first forgets the results that are
 * too old, and then the oldest written, so the memory used has a limit.
 *
 * @param key - Name of the cached value.
 * @param value - The result.
 * @param ttlMs - How long the result stays fresh, in milliseconds.
 */
function writeEntry(key: string, value: unknown, ttlMs: number): void {
  const now = Date.now();
  entries.delete(key);
  entries.set(key, {
    value,
    expiresAt: now + ttlMs,
    forgetAt: now + ttlMs + STALE_FALLBACK_MS,
  });

  if (entries.size <= MAX_ENTRIES) {
    return;
  }
  for (const [name, entry] of entries) {
    if (entry.forgetAt <= now) {
      entries.delete(name);
    }
  }
  for (const name of entries.keys()) {
    if (entries.size <= MAX_ENTRIES) {
      break;
    }
    entries.delete(name);
  }
}

/**
 * Remembers the result of a slow or rate-limited call for a while.
 * If the call fails and an older result exists, that one is returned instead
 * (better slightly old than an error). Calls made while one is already running
 * share it. A stale result is kept for {@link STALE_FALLBACK_MS} at most, and
 * never more than {@link MAX_ENTRIES} results are kept.
 *
 * @param key - Name of the cached value; one per kind of call.
 * @param ttlMs - How long the result stays fresh, in milliseconds.
 * @param load - Does the real call.
 * @returns The fresh result, or the previous one when `load` fails.
 * @throws Whatever `load` throws, when there is no previous result.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
): Promise<T> {
  const entry = readEntry(key, Date.now());
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value as T;
  }

  const running = loading.get(key);
  if (running) {
    return running as Promise<T>;
  }

  const request = load()
    .then(value => {
      writeEntry(key, value, ttlMs);
      return value;
    })
    .catch((error: unknown) => {
      if (entry) {
        return entry.value as T;
      }
      throw error;
    })
    .finally(() => loading.delete(key));

  loading.set(key, request);
  return request;
}

/**
 * How many results are kept now. Only meant for tests.
 *
 * @returns The number of entries.
 */
export const cacheSize = (): number => entries.size;

/** Forgets every remembered result. Only meant for tests, which must not see each other's data. */
export function clearCache(): void {
  entries.clear();
  loading.clear();
}
