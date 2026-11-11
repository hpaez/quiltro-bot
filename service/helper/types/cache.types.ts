/** A remembered value and when it stops being fresh. */
export interface CacheEntry {
  /** What was remembered. */
  value: unknown;
  /** When it stops being fresh (milliseconds since 1970). */
  expiresAt: number;
}
