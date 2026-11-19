import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_ENTRIES,
  STALE_FALLBACK_MS,
  cacheSize,
  cached,
  clearCache,
} from '../../../service/helper/cache';

let counter = 0;
const newKey = (): string => `test-key-${(counter += 1)}`;

const TTL_MS = 1000;

describe('cached', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearCache();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('[ERROR] gives the previous result when the reload fails', async () => {
    const key = newKey();
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('old')
      .mockRejectedValueOnce(new Error('the API is down'));

    await cached(key, TTL_MS, load);
    vi.advanceTimersByTime(TTL_MS + 1);

    expect(await cached(key, TTL_MS, load)).toBe('old');
  });

  it('[ERROR] throws when it fails and there is nothing from before', async () => {
    await expect(
      cached(newKey(), TTL_MS, () => Promise.reject(new Error('down'))),
    ).rejects.toThrow('down');
  });

  it('[ERROR] throws when the previous result is too old to stand in for a failure', async () => {
    const key = newKey();
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('very old')
      .mockRejectedValueOnce(new Error('the API is down'));

    await cached(key, TTL_MS, load);
    vi.advanceTimersByTime(TTL_MS + STALE_FALLBACK_MS);

    await expect(cached(key, TTL_MS, load)).rejects.toThrow('the API is down');
  });

  it('[ERROR] does not remember a failure', async () => {
    const key = newKey();
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce('back');

    await expect(cached(key, TTL_MS, load)).rejects.toThrow('down');
    expect(await cached(key, TTL_MS, load)).toBe('back');
  });

  it('[SUCCESS] keeps the result while it is fresh', async () => {
    const key = newKey();
    const load = vi.fn().mockResolvedValue('value');

    expect(await cached(key, TTL_MS, load)).toBe('value');
    vi.advanceTimersByTime(TTL_MS - 1);
    expect(await cached(key, TTL_MS, load)).toBe('value');

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] loads again once the result is stale', async () => {
    const key = newKey();
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('old')
      .mockResolvedValueOnce('new');

    expect(await cached(key, TTL_MS, load)).toBe('old');
    vi.advanceTimersByTime(TTL_MS + 1);
    expect(await cached(key, TTL_MS, load)).toBe('new');
  });

  it('[SUCCESS] shares one call between requests made at the same time', async () => {
    const key = newKey();
    const load = vi.fn().mockResolvedValue('shared');

    const results = await Promise.all([
      cached(key, TTL_MS, load),
      cached(key, TTL_MS, load),
      cached(key, TTL_MS, load),
    ]);

    expect(results).toEqual(['shared', 'shared', 'shared']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] never keeps more than the limit of results, forgetting the oldest first', async () => {
    const first = newKey();
    await cached(first, TTL_MS, () => Promise.resolve('first'));
    await Promise.all(
      Array.from({ length: MAX_ENTRIES }, (_, index) =>
        cached(newKey(), TTL_MS, () => Promise.resolve(index)),
      ),
    );

    expect(cacheSize()).toBe(MAX_ENTRIES);
    const load = vi.fn().mockResolvedValue('loaded again');
    expect(await cached(first, TTL_MS, load)).toBe('loaded again');
    expect(load).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] forgets the results that are too old before the newest ones when it is full', async () => {
    const old = newKey();
    await cached(old, TTL_MS, () => Promise.resolve('old'));
    vi.advanceTimersByTime(TTL_MS + STALE_FALLBACK_MS);
    const kept = newKey();
    await cached(kept, TTL_MS, () => Promise.resolve('kept'));
    await Promise.all(
      Array.from({ length: MAX_ENTRIES - 1 }, (_, index) =>
        cached(newKey(), TTL_MS, () => Promise.resolve(index)),
      ),
    );

    expect(cacheSize()).toBe(MAX_ENTRIES);
    const load = vi.fn().mockResolvedValue('new');
    expect(await cached(kept, TTL_MS, load)).toBe('kept');
    expect(load).not.toHaveBeenCalled();
  });

  it('[SUCCESS] keeps different keys apart', async () => {
    const a = await cached(newKey(), TTL_MS, () => Promise.resolve('a'));
    const b = await cached(newKey(), TTL_MS, () => Promise.resolve('b'));

    expect([a, b]).toEqual(['a', 'b']);
  });
});
