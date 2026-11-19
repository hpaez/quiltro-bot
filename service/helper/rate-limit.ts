import type { RateLimiter, RateLimitOptions } from './types/rate-limit.types';

/**
 * Creates a limit of uses per key in a sliding window (e.g. 5 uses of a command
 * every 30 seconds per user). It lives in memory, so it starts empty again when
 * the bot restarts, and it never remembers more than `maxKeys` keys.
 *
 * @param options - Uses allowed, length of the window and most keys remembered.
 * @returns The limiter.
 */
export function createRateLimiter({
  limit,
  windowMs,
  maxKeys,
}: RateLimitOptions): RateLimiter {
  const uses = new Map<string, number[]>();

  /**
   * Forgets the keys without uses inside the window, and then the oldest used
   * until there is room for one more.
   *
   * @param now - Current time (milliseconds since 1970).
   */
  const makeRoom = (now: number): void => {
    for (const [key, times] of uses) {
      if ((times.at(-1) ?? 0) <= now - windowMs) {
        uses.delete(key);
      }
    }
    for (const key of uses.keys()) {
      if (uses.size < maxKeys) {
        break;
      }
      uses.delete(key);
    }
  };

  return {
    take(key, now = Date.now()) {
      const recent = (uses.get(key) ?? []).filter(
        time => time > now - windowMs,
      );

      if (recent.length >= limit) {
        uses.set(key, recent);
        return (recent[0] ?? now) + windowMs - now;
      }

      uses.delete(key);
      if (uses.size >= maxKeys) {
        makeRoom(now);
      }
      uses.set(key, [...recent, now]);
      return 0;
    },
  };
}
