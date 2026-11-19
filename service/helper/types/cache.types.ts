/** A remembered value and how long it may be used. */
export interface CacheEntry {
  /** What was remembered. */
  value: unknown;
  /** When it stops being fresh (milliseconds since 1970). */
  expiresAt: number;
  /** When it is forgotten, even as a fallback for a failed reload (milliseconds since 1970). */
  forgetAt: number;
}
