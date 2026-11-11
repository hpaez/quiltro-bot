import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { coinUrl, findCoin } from '../../../service/integrations/coinmarketcap';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const coin = (overrides: Record<string, unknown> = {}) => ({
  name: 'Bitcoin',
  symbol: 'BTC',
  slug: 'bitcoin',
  cmc_rank: 1,
  is_active: 1,
  quote: [
    {
      price: 65000.5,
      percent_change_1h: 0.1,
      percent_change_24h: -1.2,
      percent_change_7d: 3,
      percent_change_30d: 10,
      market_cap: 1.2e12,
      volume_24h: 3e10,
      last_updated: '2026-11-08T15:00:00.000Z',
    },
  ],
  ...overrides,
});

/** Answers by the parameter asked (`symbol` or `slug`); an Error is thrown. */
const serve = (answers: { symbol?: unknown; slug?: unknown }): void => {
  vi.spyOn(http, 'get').mockImplementation((_url, options) => {
    const params = options?.params ?? {};
    const body = 'symbol' in params ? answers.symbol : answers.slug;
    if (body instanceof Error) {
      return Promise.reject(body);
    }
    return Promise.resolve({
      data: { data: body ?? [] },
      status: 200,
      headers: new Headers(),
    } as never);
  });
};

const asked = (): string[] =>
  vi
    .mocked(http.get)
    .mock.calls.map(
      ([, options]) => Object.keys(options?.params ?? {})[0] ?? '',
    );

beforeEach(() => {
  clearCache();
});

describe('findCoin', () => {
  it('[ERROR] says the coin does not exist when neither lookup finds it', async () => {
    serve({ symbol: new HttpError(400), slug: new HttpError(400) });

    await expect(findCoin('zzzz')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] names what the user wrote in the not found message', async () => {
    serve({});

    await expect(findCoin('  ZZZ  ')).rejects.toThrow('**ZZZ**');
  });

  it('[ERROR] turns a rate limit into an UpstreamError', async () => {
    serve({ symbol: new HttpError(429), slug: new HttpError(429) });

    await expect(findCoin('BTC')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['inactive', coin({ is_active: 0 })],
    ['unranked', coin({ cmc_rank: null })],
    ['without a price', coin({ quote: [{ last_updated: 'x' }] })],
    ['without quotes', coin({ quote: 'none' })],
    ['without a date', coin({ quote: [{ price: 1 }] })],
    ['without a name', coin({ name: 5 })],
    ['not an object', 'x'],
  ])('[ERROR] ignores a coin that is %s', async (_, bad) => {
    serve({ symbol: [bad], slug: [] });

    await expect(findCoin('BTC')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] answers not found when the data is not a list', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: { data: 'x' },
      status: 200,
      headers: new Headers(),
    });

    await expect(findCoin('BTC')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] does not look a text with symbols up as a symbol', async () => {
    serve({ slug: new HttpError(400) });

    await expect(findCoin('??')).rejects.toBeInstanceOf(NotFoundError);
    expect(asked()).toEqual(['slug']);
  });

  it('[SUCCESS] reads the quote of a coin', async () => {
    serve({ symbol: [coin()] });

    await expect(findCoin('btc')).resolves.toEqual({
      name: 'Bitcoin',
      symbol: 'BTC',
      slug: 'bitcoin',
      rank: 1,
      price: 65000.5,
      change1h: 0.1,
      change24h: -1.2,
      change7d: 3,
      change30d: 10,
      marketCap: 1.2e12,
      volume24h: 3e10,
      updatedAt: '2026-11-08T15:00:00.000Z',
    });
  });

  it('[SUCCESS] picks the best ranked of the tokens that share a symbol', async () => {
    serve({
      symbol: [
        coin({ name: 'Fake BTC', cmc_rank: 900 }),
        coin(),
        coin({ name: 'Other', cmc_rank: 5 }),
      ],
    });

    expect((await findCoin('BTC')).name).toBe('Bitcoin');
  });

  it('[SUCCESS] tries a short text as a symbol first, then as a slug', async () => {
    serve({ symbol: new HttpError(400), slug: [coin()] });

    await findCoin('ETH');

    expect(asked()).toEqual(['symbol', 'slug']);
  });

  it('[SUCCESS] tries a long text or a name as a slug first, then as a symbol', async () => {
    serve({ slug: [], symbol: [coin()] });

    await findCoin('bitcoin');
    expect(asked()).toEqual(['slug', 'symbol']);

    clearCache();
    vi.mocked(http.get).mockClear();
    serve({ slug: [coin({ name: 'Shiba Inu', slug: 'shiba-inu' })] });

    expect((await findCoin('shiba inu')).slug).toBe('shiba-inu');
    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      slug: 'shiba-inu',
    });
  });

  it('[SUCCESS] cuts a very long text and keeps the answer for a while', async () => {
    serve({ slug: [coin()] });

    await findCoin('a'.repeat(80));
    await findCoin('a'.repeat(80));

    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      slug: 'a'.repeat(40),
    });
    expect(http.get).toHaveBeenCalledTimes(1);
  });
});

describe('coinUrl', () => {
  it('[SUCCESS] links to the page of the coin', () => {
    expect(coinUrl({ slug: 'shiba-inu' } as never)).toBe(
      'https://coinmarketcap.com/currencies/shiba-inu/',
    );
  });
});
