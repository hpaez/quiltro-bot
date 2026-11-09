import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cached } from '../../../service/helper/cache';

// The cache is shared by the whole module, so every test uses its own key.
let counter = 0;
const newKey = (): string => `test-key-${(counter += 1)}`;

const TTL_MS = 1000;

describe('cached', () => {
  beforeEach(() => {
    vi.useFakeTimers();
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

  it('[SUCCESS] keeps different keys apart', async () => {
    const a = await cached(newKey(), TTL_MS, () => Promise.resolve('a'));
    const b = await cached(newKey(), TTL_MS, () => Promise.resolve('b'));

    expect([a, b]).toEqual(['a', 'b']);
  });
});
