import { cached } from './cache';
import { UpstreamError } from './errors';
import { describeHttpError } from './http';
import { logger } from './logger';
import { t } from '../i18n/i18n';
import type { UpstreamMessage } from './types/upstream.types';

/**
 * Runs a call to an external API. If it fails, the technical detail is logged
 * (without the URL) and the user only sees `userMessage`.
 *
 * @param label - What was being done, for the log (e.g. `Steam search`).
 * @param userMessage - Key of the friendly message shown to the Discord user on failure (with its values,
 *   when it has placeholders); it is written in the user's language.
 * @param gifTag - What to search on Giphy to illustrate the failure (optional).
 * @param call - The request to run.
 * @returns Whatever `call` resolves to.
 * @throws {UpstreamError} When `call` fails.
 */
export async function callUpstream<T>(
  label: string,
  userMessage: UpstreamMessage,
  call: () => Promise<T>,
  gifTag?: string,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    logger.error(`${label} failed:`, describeHttpError(error));
    throw new UpstreamError(
      t(typeof userMessage === 'string' ? { id: userMessage } : userMessage),
      gifTag,
    );
  }
}

/**
 * Runs a call to an external API and remembers its result for a while:
 * {@link cached} and {@link callUpstream} together, which almost every integration needs.
 *
 * @param key - Name of the cached value; one per kind of call.
 * @param ttlMs - How long the result stays fresh, in milliseconds.
 * @param label - What was being done, for the log (e.g. `Steam search`).
 * @param userMessage - Key of the friendly message shown to the Discord user on failure (with its values,
 *   when it has placeholders); it is written in the user's language.
 * @param call - The request to run.
 * @returns The fresh result, or the previous one when `call` fails.
 * @throws {UpstreamError} When `call` fails and there is no previous result.
 */
export const cachedUpstream = <T>(
  key: string,
  ttlMs: number,
  label: string,
  userMessage: UpstreamMessage,
  call: () => Promise<T>,
): Promise<T> =>
  cached(key, ttlMs, () => callUpstream(label, userMessage, call));
