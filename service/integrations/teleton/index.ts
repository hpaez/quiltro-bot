import { dig, numberOf, stringOf } from '../../helper/guards';
import { http } from '../../helper/http';
import { formatNumber } from '../../helper/price';
import { cachedUpstream } from '../../helper/upstream';

const URL = 'https://computo-cdn.teleton.cl/computo.json';
/** The figure is updated every few minutes, so a minute is plenty. */
const CACHE_TTL_MS = 60_000;
/** Digits with dots as thousands separator, as Teletón writes it (`21.493.010.747`). */
const AMOUNT = /^\d{1,3}(?:\.\d{3})*$/;

/**
 * Gets the total raised so far by the Teletón.
 *
 * @returns The amount in pesos, written with dots (`21.493.010.747`).
 * @throws {UpstreamError} When Teletón does not answer or sends something unexpected.
 */
export const getTeletonTotal = (): Promise<string> =>
  cachedUpstream(
    'teleton:total',
    CACHE_TTL_MS,
    'Teletón',
    '🛠️ No pude consultar el cómputo de la Teletón. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(URL);
      const figure = dig(data, 'cifra');
      const number = numberOf(figure);
      const amount =
        number === undefined ? stringOf(figure) : formatNumber(number, 0);

      if (!amount || !AMOUNT.test(amount)) {
        throw new Error('Unexpected Teletón answer');
      }
      return amount;
    },
  );
