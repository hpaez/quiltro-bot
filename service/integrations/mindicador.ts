import { cached } from '../helper/cache';
import { isRecord } from '../helper/guards';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { Indicator, Indicators } from './types/mindicador.types';
import { IndicatorCode } from './types/mindicador.types';

const URL = 'https://mindicador.cl/api';
/** The values change once a day, so a few minutes of memory loses nothing. */
const CACHE_TTL_MS = 15 * 60_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

/**
 * Checks one indicator of the answer. A wrong value would end up in a
 * conversion, so anything unexpected is an error instead of a guess.
 *
 * @param code - Which indicator it should be.
 * @param raw - What the API sent for it.
 * @returns The indicator, with only the fields we use.
 * @throws {Error} When the indicator is missing or has no valid value or date.
 */
function parseIndicator(code: IndicatorCode, raw: unknown): Indicator {
  if (!isRecord(raw)) throw new Error(`"${code}" is missing`);

  const { nombre, fecha, valor } = raw;

  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) {
    throw new Error(`"${code}" has no valid value`);
  }
  if (typeof fecha !== 'string' || !ISO_DATE.test(fecha)) {
    throw new Error(`"${code}" has no valid date`);
  }

  return {
    name: typeof nombre === 'string' ? nombre : code,
    date: fecha,
    value: valor,
  };
}

/**
 * Reads the latest value of every indicator from mindicador.cl.
 *
 * @returns The indicators, checked.
 * @throws {UpstreamError} When the request fails or the answer is not what we expect.
 */
const loadIndicators = (): Promise<Indicators> =>
  callUpstream(
    'Mindicador',
    '🛠️ No pude traer los indicadores: mindicador.cl no responde. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(URL);
      if (!isRecord(data)) throw new Error('unexpected answer');

      return {
        [IndicatorCode.Uf]: parseIndicator(
          IndicatorCode.Uf,
          data[IndicatorCode.Uf],
        ),
        [IndicatorCode.Dollar]: parseIndicator(
          IndicatorCode.Dollar,
          data[IndicatorCode.Dollar],
        ),
        [IndicatorCode.Euro]: parseIndicator(
          IndicatorCode.Euro,
          data[IndicatorCode.Euro],
        ),
        [IndicatorCode.Utm]: parseIndicator(
          IndicatorCode.Utm,
          data[IndicatorCode.Utm],
        ),
      };
    },
  );

/**
 * Gets UF, dollar, euro and UTM. The answer is kept for a few minutes, and if
 * the API fails the previous one is used.
 *
 * @returns The latest indicators.
 * @throws {UpstreamError} When the API fails and nothing was kept from before.
 */
export const getIndicators = (): Promise<Indicators> =>
  cached('mindicador', CACHE_TTL_MS, loadIndicators);
