/**
 * Tells whether a value is an object whose fields can be read.
 *
 * @param value - Anything an external API sent.
 * @returns `true` for objects (not `null`).
 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * Reads a number an external API may or may not send.
 *
 * @param value - Anything.
 * @returns The number, or `undefined` when it is missing or not finite.
 */
export const numberOf = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

/**
 * Reads a text an external API may or may not send.
 *
 * @param value - Anything.
 * @returns The text, or `undefined` when it is missing or blank.
 */
export const stringOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

/**
 * Walks into nested objects of an external answer without trusting its shape.
 *
 * @param value - Anything, usually the parsed body of a response.
 * @param keys - Names to follow, one level each.
 * @returns What is at the end of the path, or `undefined` when any step is missing.
 */
export const dig = (value: unknown, ...keys: string[]): unknown =>
  keys.reduce<unknown>(
    (current, key) => (isRecord(current) ? current[key] : undefined),
    value,
  );
