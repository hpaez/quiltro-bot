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

/**
 * Lowers the case and removes the accents, so texts can be compared loosely.
 *
 * @param text - Any text.
 * @returns For example `Cámara RTX` becomes `camara rtx`.
 */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Tells whether a text contains every word of a search (in any order).
 *
 * @param text - Text to look into (a product name, for instance).
 * @param search - Words written by the user.
 * @returns `true` when each word appears in the text, ignoring case and accents.
 */
export const containsAllWords = (text: string, search: string): boolean => {
  const haystack = normalizeText(text);
  return normalizeText(search)
    .split(/\s+/)
    .filter(Boolean)
    .every(word => haystack.includes(word));
};
