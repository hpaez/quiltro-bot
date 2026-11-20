import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../../service/helper/errors';
import type { Coin } from '../../../service/integrations/types/coinmarketcap.types';
import { findCoin } from '../../../service/integrations/coinmarketcap';
import { getQuote } from '../../../service/integrations/yahoo';
import type { Quote } from '../../../service/integrations/types/yahoo.types';
import { getCrypto } from '../../../service/business-logic/crypto';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/coinmarketcap', () => ({
  findCoin: vi.fn(),
  coinUrl: (coin: { slug: string }) =>
    `https://coinmarketcap.com/currencies/${coin.slug}/`,
}));
vi.mock('../../../service/integrations/yahoo', () => ({ getQuote: vi.fn() }));

const bitcoin: Coin = {
  name: 'Bitcoin',
  symbol: 'BTC',
  slug: 'bitcoin',
  rank: 1,
  price: 65000.5,
  change1h: -0.1,
  change24h: 2.5,
  change7d: 5,
  change30d: -3,
  marketCap: 1_300_000_000_000,
  volume24h: 30_000_000_000,
  updatedAt: '2026-11-07T12:00:00.000Z',
};

beforeEach(() => {
  vi.mocked(findCoin).mockResolvedValue(bitcoin);
  vi.mocked(getQuote).mockResolvedValue({ price: 930 } as Quote);
});

useLanguage(Language.SpanishLatam);

describe('getCrypto', () => {
  it('[ERROR] skips what CoinMarketCap does not send', async () => {
    vi.mocked(findCoin).mockResolvedValue({
      ...bitcoin,
      change1h: undefined,
      change7d: undefined,
      change30d: undefined,
      marketCap: undefined,
      volume24h: undefined,
    });

    const { fields } = await getCrypto('btc');

    expect(fields).toEqual([]);
  });

  it('[ERROR] leaves out the change of the day when CoinMarketCap does not send it', async () => {
    vi.mocked(findCoin).mockResolvedValue({ ...bitcoin, change24h: undefined });

    const { description } = await getCrypto('btc');

    expect(description).not.toContain('en 24 horas');
  });

  it('[ERROR] still answers in dollars when the exchange rate is not available', async () => {
    vi.mocked(getQuote).mockRejectedValue(new Error('Yahoo is down'));

    const data = await getCrypto('btc');

    expect(data.description).toContain('## US$65.000,50');
    expect(data.description).not.toContain('≈');
  });

  it('[ERROR] fails when the coin does not exist', async () => {
    vi.mocked(findCoin).mockRejectedValue(new NotFoundError('not found'));

    await expect(getCrypto('nothing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[SUCCESS] shows the price in dollars and in pesos', async () => {
    const data = await getCrypto('btc');

    expect(data.title).toBe('Bitcoin (BTC)');
    expect(data.url).toBe('https://coinmarketcap.com/currencies/bitcoin/');
    expect(data.description).toContain('puesto #1 por capitalización');
    expect(data.description).toContain('## US$65.000,50');
    expect(data.description).toContain('≈ $60.450.465');
    expect(data.description).toContain('📈 +2,5% en 24 horas');
  });

  it('[SUCCESS] colors the embed by the change of the day', async () => {
    const up = await getCrypto('btc');
    vi.mocked(findCoin).mockResolvedValue({ ...bitcoin, change24h: -4 });
    const down = await getCrypto('btc');

    expect(up.color).not.toBe(down.color);
    expect(down.description).toContain('📉 -4% en 24 horas');
  });

  it('[SUCCESS] lists the other changes, the market cap and the volume', async () => {
    const { fields } = await getCrypto('btc');

    expect(fields.map(field => field.name)).toEqual([
      'Cambio 1 h',
      'Cambio 7 días',
      'Cambio 30 días',
      'Capitalización',
      'Volumen 24 h',
    ]);
    expect(fields.find(f => f.name === 'Capitalización')?.value).toBe(
      'US$1,3 billones',
    );
  });
});
