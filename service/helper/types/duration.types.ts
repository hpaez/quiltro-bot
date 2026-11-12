/** A length of time while it is being written unit by unit. */
export interface SpanParts {
  /** Seconds not written yet. */
  left: number;
  /** The units written so far (`2h`, `30m`). */
  text: string[];
}
