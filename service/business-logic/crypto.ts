import { logger } from '../helper/logger';
import { formatCompact, formatMoney, formatPercent } from '../helper/money';
import { coinUrl, findCoin } from '../integrations/coinmarketcap';
import { getIndicators } from '../integrations/mindicador';
import { IndicatorCode } from '../integrations/mindicador/types';
import type { MarketEmbedData, MarketEmbedField } from './embed.types';
import { NOT_ADVICE, trendOf } from './market';

const MS_PER_SECOND = 1000;
const SOURCE = `Fuente: CoinMarketCap. El precio en pesos usa el dólar observado, es aproximado. ${NOT_ADVICE}`;

/**
 * Gets the value of a dollar in pesos, or nothing if it is not available: the
 * price in dollars is the real data and should not fail because of it.
 *
 * @returns Pesos per dollar, or `undefined`.
 */
async function getDollarInPesos(): Promise<number | undefined> {
  try {
    return (await getIndicators())[IndicatorCode.Dollar].value;
  } catch {
    logger.warn('Dollar not available, the crypto price shows only dollars');
    return undefined;
  }
}

/**
 * Tells the latest price of a cryptocurrency.
 *
 * @param query - Symbol or name written by the user (`BTC`, `bitcoin`).
 * @returns What the embed shows.
 * @throws {NotFoundError} When CoinMarketCap does not know it.
 * @throws {UpstreamError} When CoinMarketCap fails or limits the access.
 */
export async function getCrypto(query: string): Promise<MarketEmbedData> {
  const [coin, dollar] = await Promise.all([
    findCoin(query),
    getDollarInPesos(),
  ]);
  const trend = trendOf(coin.change24h);

  const lines = [`## ${formatMoney(coin.price, 'USD')}`];
  if (dollar !== undefined) {
    lines.push(`≈ ${formatMoney(coin.price * dollar, 'CLP')}`);
  }
  if (coin.change24h !== undefined) {
    lines.push(`${trend.icon} ${formatPercent(coin.change24h)} en 24 horas`);
  }
  const seconds = Math.floor(Date.parse(coin.updatedAt) / MS_PER_SECOND);
  lines.push(`🕒 Actualizado <t:${seconds}:R>`);

  const changes: [string, number | undefined][] = [
    ['Cambio 1 h', coin.change1h],
    ['Cambio 7 días', coin.change7d],
    ['Cambio 30 días', coin.change30d],
  ];
  const candidates: [string, string | undefined][] = [
    ...changes.map(([name, value]): [string, string | undefined] => [
      name,
      value === undefined ? undefined : formatPercent(value),
    ]),
    [
      'Capitalización',
      coin.marketCap ? `US$${formatCompact(coin.marketCap)}` : undefined,
    ],
    [
      'Volumen 24 h',
      coin.volume24h ? `US$${formatCompact(coin.volume24h)}` : undefined,
    ],
  ];
  const fields: MarketEmbedField[] = candidates.flatMap(([name, value]) =>
    value === undefined ? [] : [{ name, value, inline: true }],
  );

  return {
    title: `${coin.name} (${coin.symbol})`,
    url: coinUrl(coin),
    description: `-# Criptomoneda · puesto #${coin.rank} por capitalización\n${lines.join('\n')}`,
    color: trend.color,
    fields,
    source: SOURCE,
  };
}
