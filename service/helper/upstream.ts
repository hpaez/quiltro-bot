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
