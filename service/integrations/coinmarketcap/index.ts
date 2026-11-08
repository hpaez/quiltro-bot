import { cached } from '../../helper/cache';
import { NotFoundError } from '../../helper/errors';
import { isRecord } from '../../helper/guards';
import { HttpError, http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type { Coin } from './types';

export type { Coin } from './types';

/** Public endpoint that needs no key. Its terms are for evaluation, and it limits anonymous use. */
const URL =
  'https://pro-api.coinmarketcap.com/public-api/v3/cryptocurrency/quotes/latest';
const CACHE_TTL_MS = 2 * 60_000;
/** Longest symbol or name worth asking about. */
const MAX_QUERY_LENGTH = 40;
const SYMBOL = /^[A-Za-z0-9]{1,12}$/;

/**
 * Reads a number the API may or may not send.
 *
 * @param value - Anything.
 * @returns The number, or `undefined` when it is missing or not finite.
 */
const numberOf = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

/**
 * Checks one coin of the answer.
 *
 * @param raw - What the API sent for one coin.
 * @returns The coin, or `undefined` when it is inactive, unranked or has no price.
 */
function parseCoin(raw: unknown): Coin | undefined {
  if (!isRecord(raw)) return undefined;

  const { name, symbol, slug, cmc_rank: rank, is_active: active, quote } = raw;
  const usd: unknown = Array.isArray(quote)
    ? (quote as unknown[])[0]
    : undefined;
  if (!isRecord(usd)) return undefined;

  const price = numberOf(usd.price);
  const updatedAt = usd.last_updated;
  if (
    typeof name !== 'string' ||
    typeof symbol !== 'string' ||
    typeof slug !== 'string' ||
    typeof updatedAt !== 'string' ||
    active !== 1 ||
    price === undefined ||
    numberOf(rank) === undefined
  ) {
    return undefined;
  }

  return {
    name,
    symbol,
    slug,
    rank: numberOf(rank) ?? 0,
    price,
    change1h: numberOf(usd.percent_change_1h),
    change24h: numberOf(usd.percent_change_24h),
    change7d: numberOf(usd.percent_change_7d),
    change30d: numberOf(usd.percent_change_30d),
    marketCap: numberOf(usd.market_cap),
    volume24h: numberOf(usd.volume_24h),
    updatedAt,
  };
}

/**
 * Asks for coins by symbol or by slug. Many tokens share a symbol (there are dozens of
 * `BTC`), so of all the active ones the one with the best rank is the real one.
 *
 * @param field - `symbol` or `slug`.
 * @param value - The symbol (`BTC`) or the slug (`bitcoin`).
 * @returns The best ranked coin, or `undefined` when CoinMarketCap does not know it.
 * @throws {HttpError} When the request fails for any reason but an unknown value.
 */
async function lookUp(
  field: 'symbol' | 'slug',
  value: string,
): Promise<Coin | undefined> {
  try {
    const { data } = await http.get<unknown>(URL, {
      params: { [field]: value, convert: 'USD' },
    });
    const list = isRecord(data) && Array.isArray(data.data) ? data.data : [];

    return list
      .map(parseCoin)
      .filter((coin): coin is Coin => coin !== undefined)
      .sort((a, b) => a.rank - b.rank)[0];
  } catch (error) {
    // An unknown symbol or slug is answered with 400, which is a result and not a failure.
    if (error instanceof HttpError && error.status === 400) return undefined;
    throw error;
  }
}

/**
 * Finds a cryptocurrency by its symbol (`BTC`) or its name (`bitcoin`, `shiba inu`)
 * and gets its latest quote in dollars. The answer is kept for two minutes.
 *
 * @param query - Symbol or name written by the user.
 * @returns The coin with the best rank among those that match.
 * @throws {NotFoundError} When CoinMarketCap does not know it.
 * @throws {UpstreamError} When CoinMarketCap fails or limits the access.
 */
export async function findCoin(query: string): Promise<Coin> {
  const text = query.trim().slice(0, MAX_QUERY_LENGTH);
  const slug = text.toLowerCase().replace(/\s+/g, '-');

  const coin = await cached(`coinmarketcap:${slug}`, CACHE_TTL_MS, () =>
    callUpstream(
      'CoinMarketCap',
      '🛠️ No pude consultar CoinMarketCap: no responde o está limitando el acceso sin clave. Prueba en un minuto, o usa `/stock` con el nombre de la moneda (por ejemplo `bitcoin`).',
      async () =>
        (SYMBOL.test(text)
          ? await lookUp('symbol', text.toUpperCase())
          : undefined) ?? (await lookUp('slug', slug)),
    ),
  );

  if (!coin) {
    throw new NotFoundError(
      `🔍 No encontré ninguna criptomoneda llamada **${text}**. Prueba con el símbolo (\`BTC\`) o el nombre (\`bitcoin\`).`,
    );
  }
  return coin;
}

/** Address of the page of a coin on CoinMarketCap. */
export const coinUrl = (coin: Coin): string =>
  `https://coinmarketcap.com/currencies/${encodeURIComponent(coin.slug)}/`;
