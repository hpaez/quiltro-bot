/** How many uses a {@link RateLimiter} allows. */
export interface RateLimitOptions {
  /** Uses allowed inside one window. */
  limit: number;
  /** Length of the window, in milliseconds. */
  windowMs: number;
  /** Most keys remembered at once; the oldest used is forgotten first. */
  maxKeys: number;
}

/** Counts the uses of each key inside a sliding window. */
export interface RateLimiter {
  /**
   * Counts one use of `key` when it is allowed.
   *
   * @param key - Who is using what (e.g. user and command).
   * @param now - Current time (milliseconds since 1970).
   * @returns `0` when the use is allowed, or the milliseconds to wait for the next one.
   */
  take: (key: string, now?: number) => number;
}
