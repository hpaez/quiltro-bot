import { formatCompact, formatMoney, formatPercent } from '../helper/money';
import { findTicker, getQuote, quoteUrl } from '../integrations/yahoo';
import type { Quote } from '../integrations/yahoo';
import type { MarketEmbedData, MarketEmbedField } from './embed.types';
import { NOT_ADVICE, trendOf } from './market';

const MS_PER_SECOND = 1000;
const SOURCE = `Fuente: Yahoo Finance. Los precios pueden venir con retraso. ${NOT_ADVICE}`;

/** Names of the kinds of ticker, for the title. */
const KIND_LABELS: Record<string, string> = {
  EQUITY: 'Acción',
  ETF: 'ETF',
  INDEX: 'Índice',
  MUTUALFUND: 'Fondo mutuo',
  CRYPTOCURRENCY: 'Criptomoneda',
};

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
      'Rango del día',
      describeRange(quote.dayLow, quote.dayHigh, quote.currency),
    ],
    [
      'Rango 52 semanas',
      describeRange(quote.weekLow52, quote.weekHigh52, quote.currency),
    ],
    [
      'Cierre anterior',
      quote.previousClose === undefined
        ? undefined
        : formatMoney(quote.previousClose, quote.currency),
    ],
    [
      'Volumen',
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
      `${trend.icon} ${formatMoney(change, quote.currency)} (${formatPercent(percent)}) respecto al cierre anterior`,
    );
  }
  const seconds = Math.floor(Date.parse(quote.priceTime) / MS_PER_SECOND);
  lines.push(`🕒 Último precio <t:${seconds}:R>`);

  const kind = KIND_LABELS[quote.kind] ?? quote.kind;
  const exchange = quote.exchange ? ` · ${quote.exchange}` : '';

  return {
    title: `${quote.name} (${quote.symbol})`,
    url: quoteUrl(quote.symbol),
    description: `-# ${kind}${exchange}\n${lines.join('\n')}`,
    color: trend.color,
    fields: buildFields(quote),
    source: SOURCE,
  };
}
