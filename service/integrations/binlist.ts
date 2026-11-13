import { UpstreamError } from '../helper/errors';
import { dig, stringOf } from '../helper/guards';
import { describeHttpError, HttpError, http } from '../helper/http';
import { logger } from '../helper/logger';
import type { BinInfo } from './types/binlist.types';

const LOOKUP_URL = 'https://lookup.binlist.net';
const TOO_MANY_REQUESTS = 429;
const NOT_FOUND = 404;

/**
 * Turns the answer of binlist.net into ours.
 *
 * @param raw - The answer.
 * @returns What is known about the BIN.
 * @throws {Error} When the answer is not an object.
 */
export function parseBin(raw: unknown): BinInfo {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('unexpected binlist answer');
  }
  const prepaid = dig(raw, 'prepaid');
  const url = stringOf(dig(raw, 'bank', 'url'));

  return {
    scheme: stringOf(dig(raw, 'scheme')),
    type: stringOf(dig(raw, 'type')),
    brand: stringOf(dig(raw, 'brand')),
    prepaid: typeof prepaid === 'boolean' ? prepaid : undefined,
    country: stringOf(dig(raw, 'country', 'name')),
    countryEmoji: stringOf(dig(raw, 'country', 'emoji')),
    bank: stringOf(dig(raw, 'bank', 'name')),
    bankUrl: url && !/^https?:\/\//i.test(url) ? `https://${url}` : url,
  };
}

/**
 * Looks up the first digits of a card (BIN) in binlist.net. The free service
 * allows very few requests, so the caller should keep the answers.
 *
 * @param bin - From 6 to 8 digits.
 * @returns What is known about the BIN, or `undefined` when binlist does not know it.
 * @throws {UpstreamError} When binlist fails or the limit of requests was reached.
 */
export async function lookupBin(bin: string): Promise<BinInfo | undefined> {
  try {
    const { data } = await http.get<unknown>(`${LOOKUP_URL}/${bin}`, {
      headers: { 'accept-version': '3' },
    });
    return parseBin(data);
  } catch (error) {
    if (error instanceof HttpError && error.status === NOT_FOUND) {
      return undefined;
    }
    logger.error('binlist failed:', describeHttpError(error));
    if (error instanceof HttpError && error.status === TOO_MANY_REQUESTS) {
      throw new UpstreamError(
        '⏳ Llegué al límite de consultas gratis de binlist.net. Prueba de nuevo en un rato.',
        'wait patience',
      );
    }
    throw new UpstreamError(
      '🛠️ binlist.net no está respondiendo. Prueba de nuevo en unos minutos.',
    );
  }
}
