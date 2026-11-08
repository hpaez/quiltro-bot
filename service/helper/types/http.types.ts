/** Result of {@link probe}. */
export interface ProbeResult {
  /** HTTP status of the answer; `undefined` when the site did not answer at all. */
  status?: number;
  /** How long the site took to answer, in milliseconds. */
  elapsedMs: number;
}
