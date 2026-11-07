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

/**
 * Puts a text on a single line and cuts it when it is too long.
 *
 * @param text - Text to shorten (line breaks become spaces).
 * @param maxLength - Most characters the result may have, the ellipsis included.
 * @returns The text, ending in `…` when it was cut.
 */
export const shorten = (text: string, maxLength: number): string => {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length > maxLength
    ? `${oneLine.slice(0, maxLength - 1).trimEnd()}…`
    : oneLine;
};
