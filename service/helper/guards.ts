/**
 * Tells whether a value is an object whose fields can be read.
 *
 * @param value - Anything an external API sent.
 * @returns `true` for objects (not `null`).
 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
