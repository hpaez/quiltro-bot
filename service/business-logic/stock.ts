import { formatCompact, formatMoney, formatPercent } from '../helper/money';
import { findTicker, getQuote, quoteUrl } from '../integrations/yahoo';
import type { Quote } from '../integrations/types/yahoo.types';
import type { MarketEmbedData, MarketEmbedField } from './types/market.types';
import { trendOf } from './market';
import { discordTimestamp } from '../helper/date';
import { getCatalog, t } from '../i18n/i18n';

/**
 * Writes the range between a low and a high, when Yahoo gives both.
 *
 * @param low - Lowest value.
 * @param high - Highest value.
 * @param currency - Currency of the values.
 * @returns `$6.375 – $6.484`, or `undefined` when one end is missing.
 */
const describeRange = (
  low: number | undefined,
  high: number | undefined,
  currency: string,
): string | undefined =>
  low === undefined || high === undefined
    ? undefined
    : `${formatMoney(low, currency)} – ${formatMoney(high, currency)}`;

/**
 * Builds the list of fields, leaving out what Yahoo did not send.
 *
 * @param quote - The latest price.
 * @returns The fields in the order the embed shows them.
 */
function buildFields(quote: Quote): MarketEmbedField[] {
  const candidates: [string, string | undefined][] = [
    [
      t({ id: 'stock.dayRange' }),
      describeRange(quote.dayLow, quote.dayHigh, quote.currency),
    ],
    [
      t({ id: 'stock.weekRange52' }),
      describeRange(quote.weekLow52, quote.weekHigh52, quote.currency),
    ],
    [
      t({ id: 'stock.previousClose' }),
      quote.previousClose === undefined
        ? undefined
        : formatMoney(quote.previousClose, quote.currency),
    ],
    [
      t({ id: 'stock.volume' }),
      quote.volume === undefined || quote.volume === 0
        ? undefined
        : formatCompact(quote.volume),
    ],
  ];

  return candidates.flatMap(([name, value]) =>
    value === undefined ? [] : [{ name, value, inline: true }],
  );
}

/**
 * Tells the latest price of a stock, fund or index.
 *
 * @param query - Name or ticker written by the user (`copec`, `AAPL`).
 * @returns What the embed shows.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When Yahoo fails.
 */
export async function getStock(query: string): Promise<MarketEmbedData> {
  const quote = await getQuote(await findTicker(query));

  const change =
    quote.previousClose === undefined
      ? undefined
      : quote.price - quote.previousClose;
  const percent =
    change === undefined || !quote.previousClose
      ? undefined
      : (change / quote.previousClose) * 100;
  const trend = trendOf(change);

  const lines = [`## ${formatMoney(quote.price, quote.currency)}`];
  if (change !== undefined && percent !== undefined) {
    lines.push(
      t({
        id: 'stock.change',
        params: {
          icon: trend.icon,
          change: formatMoney(change, quote.currency),
          percent: formatPercent(percent),
        },
      }),
    );
  }
  lines.push(
    t({
      id: 'stock.lastPrice',
      params: { time: discordTimestamp(quote.priceTime) },
    }),
  );

  const kinds: Readonly<Record<string, string>> = getCatalog().stock.kinds;
  const kind = kinds[quote.kind] ?? quote.kind;
  const exchange = quote.exchange ? ` · ${quote.exchange}` : '';

  return {
    title: `${quote.name} (${quote.symbol})`,
    url: quoteUrl(quote.symbol),
    description: `-# ${kind}${exchange}\n${lines.join('\n')}`,
    color: trend.color,
    fields: buildFields(quote),
    source: t({ id: 'common.dataFrom', params: { source: 'Yahoo Finance' } }),
  };
}
