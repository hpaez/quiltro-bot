/** A moment as a clock in some time zone shows it. */
export interface ZonedParts {
  /** Full year, such as `2026`. */
  year: number;
  /** From 1 to 12. */
  month: number;
  /** Day of the month, from 1 to 31. */
  day: number;
  /** From 0 to 23. */
  hour: number;
  /** From 0 to 59. */
  minute: number;
  /** 0 is Sunday. */
  weekday: number;
}
