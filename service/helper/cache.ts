import type { CacheEntry } from './types/cache.types';

const entries = new Map<string, CacheEntry>();
const loading = new Map<string, Promise<unknown>>();

/**
 * Remembers the result of a slow or rate-limited call for a while.
 * If the call fails and an older result exists, that one is returned instead
 * (better slightly old than an error). Calls made while one is already running
 * share it.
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
  const entry = entries.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value as T;
  }

  const running = loading.get(key);
  if (running) {
    return running as Promise<T>;
  }

  const request = load()
    .then(value => {
      entries.set(key, { value, expiresAt: Date.now() + ttlMs });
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

/** Forgets every remembered result. Only meant for tests, which must not see each other's data. */
export function clearCache(): void {
  entries.clear();
  loading.clear();
}
