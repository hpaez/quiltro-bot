import { logger } from '../helper/logger';
import { formatCompact, formatMoney, formatPercent } from '../helper/money';
import { coinUrl, findCoin } from '../integrations/coinmarketcap';
import { getQuote } from '../integrations/yahoo';
import type { Ticker } from '../integrations/types/yahoo.types';
import type { MarketEmbedData, MarketEmbedField } from './types/market.types';
import { trendOf } from './market';
import { discordTimestamp } from '../helper/date';
import { t } from '../i18n/i18n';

const USD_CLP: Ticker = {
  symbol: 'USDCLP=X',
  name: 'USD/CLP',
  kind: 'CURRENCY',
  exchange: '',
};

/**
 * Gets the value of a dollar in pesos, or nothing if it is not available: the
 * price in dollars is the real data and should not fail because of it.
 *
 * @returns Pesos per dollar, or `undefined`.
 */
async function getDollarInPesos(): Promise<number | undefined> {
  try {
    return (await getQuote(USD_CLP)).price;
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
    lines.push(
      t({
        id: 'crypto.change24h',
        params: { icon: trend.icon, change: formatPercent(coin.change24h) },
      }),
    );
  }
  lines.push(
    t({
      id: 'crypto.updated',
      params: { time: discordTimestamp(coin.updatedAt) },
    }),
  );

  const changes: [string, number | undefined][] = [
    [t({ id: 'crypto.change1h' }), coin.change1h],
    [t({ id: 'crypto.change7d' }), coin.change7d],
    [t({ id: 'crypto.change30d' }), coin.change30d],
  ];
  const candidates: [string, string | undefined][] = [
    ...changes.map(([name, value]): [string, string | undefined] => [
      name,
      value === undefined ? undefined : formatPercent(value),
    ]),
    [
      t({ id: 'crypto.marketCap' }),
      coin.marketCap ? `US$${formatCompact(coin.marketCap)}` : undefined,
    ],
    [
      t({ id: 'crypto.volume24h' }),
      coin.volume24h ? `US$${formatCompact(coin.volume24h)}` : undefined,
    ],
  ];
  const fields: MarketEmbedField[] = candidates.flatMap(([name, value]) =>
    value === undefined ? [] : [{ name, value, inline: true }],
  );

  return {
    title: `${coin.name} (${coin.symbol})`,
    url: coinUrl(coin),
    description: `-# ${t({ id: 'crypto.rank', params: { rank: coin.rank } })}\n${lines.join('\n')}`,
    color: trend.color,
    fields,
    source: t({ id: 'common.dataFrom', params: { source: 'CoinMarketCap' } }),
  };
}
