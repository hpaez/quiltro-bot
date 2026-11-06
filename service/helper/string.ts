/**
 * Joins the items with a comma, or returns the fallback when there is nothing to show.
 *
 * @param items - Items to join (missing lists are treated as empty).
 * @param fallback - Text used when the result would be empty.
 * @returns The joined items or the fallback.
 */
export const joinOrFallback = (
  items: readonly string[] | undefined,
  fallback: string,
): string => (items ?? []).join(', ') || fallback;
