import { cached } from '../../helper/cache';
import { NotFoundError } from '../../helper/errors';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type { ChartResponse, Quote, SearchResponse, Ticker } from './types';

export type { Quote, Ticker } from './types';

const SEARCH_URL = 'https://query1.finance.yahoo.com/v1/finance/search';
const CHART_URL = 'https://query1.finance.yahoo.com/v8/finance/chart';
const MS_PER_SECOND = 1000;
/** A ticker never changes name, so an hour is plenty. */
const SEARCH_TTL_MS = 60 * 60_000;
/** Prices move all day, but nobody needs them to the second. */
const QUOTE_TTL_MS = 60_000;
/** Kinds of ticker the commands show. */
const KINDS = new Set([
  'EQUITY',
  'ETF',
  'INDEX',
  'MUTUALFUND',
  'CRYPTOCURRENCY',
]);

/** Address of the page of a ticker on Yahoo Finance. */
export const quoteUrl = (symbol: string): string =>
  `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}`;

/**
 * Finds the ticker that best matches the text (`copec`, `AAPL`, `bitcoin`).
 *
 * @param query - Name or ticker written by the user.
 * @returns The first ticker Yahoo suggests that is a stock, fund, index or crypto.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When Yahoo fails.
 */
export async function findTicker(query: string): Promise<Ticker> {
  const text = query.trim();

  const found = await cached(
    `yahoo:search:${text.toLowerCase()}`,
    SEARCH_TTL_MS,
    () =>
      callUpstream(
        'Yahoo search',
        '🛠️ No pude consultar Yahoo Finance. Prueba de nuevo en unos minutos.',
        async () => {
          const { data } = await http.get<SearchResponse>(SEARCH_URL, {
            params: { q: text, quotesCount: 8, newsCount: 0, lang: 'es-CL' },
          });
          return data;
        },
      ),
  );

  const match = found.quotes?.find(
    quote => quote.symbol && quote.quoteType && KINDS.has(quote.quoteType),
  );

  if (!match?.symbol || !match.quoteType) {
    throw new NotFoundError(
      `🔍 No encontré ninguna acción, fondo o índice llamado **${text}**. Prueba con el ticker (por ejemplo \`COPEC\`, \`SQM-B\` o \`AAPL\`).`,
    );
  }

  return {
    symbol: match.symbol,
    name: match.longname ?? match.shortname ?? match.symbol,
    kind: match.quoteType,
    exchange: match.exchDisp?.trim() ?? '',
  };
}

/**
 * Gets the latest price of a ticker.
 *
 * @param ticker - A ticker found with {@link findTicker}.
 * @returns The price, the previous close and the ranges Yahoo gives.
 * @throws {UpstreamError} When Yahoo fails or sends no price.
 */
export const getQuote = (ticker: Ticker): Promise<Quote> =>
  cached(`yahoo:quote:${ticker.symbol}`, QUOTE_TTL_MS, () =>
    callUpstream(
      'Yahoo chart',
      '🛠️ Encontré el instrumento, pero Yahoo Finance no me dio su precio. Prueba de nuevo en unos minutos.',
      async () => {
        const { data } = await http.get<ChartResponse>(
          `${CHART_URL}/${encodeURIComponent(ticker.symbol)}`,
          { params: { interval: '1d', range: '1d' } },
        );

        const meta = data.chart?.result?.[0]?.meta;
        if (
          typeof meta?.regularMarketPrice !== 'number' ||
          typeof meta.regularMarketTime !== 'number'
        ) {
          throw new Error('chart without price');
        }

        return {
          symbol: ticker.symbol,
          name: meta.longName ?? meta.shortName ?? ticker.name,
          kind: meta.instrumentType ?? ticker.kind,
          exchange: meta.fullExchangeName ?? ticker.exchange,
          currency: meta.currency ?? '',
          price: meta.regularMarketPrice,
          previousClose: meta.chartPreviousClose,
          dayHigh: meta.regularMarketDayHigh,
          dayLow: meta.regularMarketDayLow,
          weekHigh52: meta.fiftyTwoWeekHigh,
          weekLow52: meta.fiftyTwoWeekLow,
          volume: meta.regularMarketVolume,
          priceTime: new Date(
            meta.regularMarketTime * MS_PER_SECOND,
          ).toISOString(),
        };
      },
    ),
  );
