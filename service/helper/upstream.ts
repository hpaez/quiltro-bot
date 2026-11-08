import { cached } from './cache';
import { UpstreamError } from './errors';
import { describeHttpError } from './http';
import { logger } from './logger';

/**
 * Runs a call to an external API. If it fails, the technical detail is logged
 * (without the URL) and the user only sees `userMessage`.
 *
 * @param label - What was being done, for the log (e.g. `Steam search`).
 * @param userMessage - Friendly message shown to the Discord user on failure.
 * @param gifTag - What to search on Giphy to illustrate the failure (optional).
 * @param call - The request to run.
 * @returns Whatever `call` resolves to.
 * @throws {UpstreamError} When `call` fails.
 */
export async function callUpstream<T>(
  label: string,
  userMessage: string,
  call: () => Promise<T>,
  gifTag?: string,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    logger.error(`${label} failed:`, describeHttpError(error));
    throw new UpstreamError(userMessage, gifTag);
  }
}

/**
 * Runs a call to an external API and remembers its result for a while:
 * {@link cached} and {@link callUpstream} together, which almost every integration needs.
 *
 * @param key - Name of the cached value; one per kind of call.
 * @param ttlMs - How long the result stays fresh, in milliseconds.
 * @param label - What was being done, for the log (e.g. `Steam search`).
 * @param userMessage - Friendly message shown to the Discord user on failure.
 * @param call - The request to run.
 * @returns The fresh result, or the previous one when `call` fails.
 * @throws {UpstreamError} When `call` fails and there is no previous result.
 */
export const cachedUpstream = <T>(
  key: string,
  ttlMs: number,
  label: string,
  userMessage: string,
  call: () => Promise<T>,
): Promise<T> =>
  cached(key, ttlMs, () => callUpstream(label, userMessage, call));
