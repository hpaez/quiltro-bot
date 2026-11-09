import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  findTicker,
  getQuote,
  quoteUrl,
} from '../../../service/integrations/yahoo';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

const ticker = {
  symbol: 'COPEC.SN',
  name: 'Copec',
  kind: 'EQUITY',
  exchange: 'Santiago',
};

beforeEach(() => {
  clearCache();
});

describe('quoteUrl', () => {
  it('[SUCCESS] links to the page of the ticker, encoding it', () => {
    expect(quoteUrl('^GSPC')).toBe('https://finance.yahoo.com/quote/%5EGSPC');
  });
});

describe('findTicker', () => {
  it('[ERROR] says nothing matches when Yahoo suggests nothing useful', async () => {
    serve({
      quotes: [
        { symbol: 'X', quoteType: 'FUTURE' },
        { quoteType: 'EQUITY' },
        { symbol: 'Y' },
      ],
    });

    await expect(findTicker('zzz')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] says nothing matches when the answer has no list', async () => {
    serve({});

    await expect(findTicker('zzz')).rejects.toThrow('**zzz**');
  });

  it('[ERROR] turns a failure of Yahoo into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(findTicker('copec')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] takes the first stock, fund, index or coin and names it', async () => {
    serve({
      quotes: [
        { symbol: 'NOPE', quoteType: 'OPTION' },
        {
          symbol: 'COPEC.SN',
          quoteType: 'EQUITY',
          longname: 'Empresas Copec S.A.',
          shortname: 'COPEC',
          exchDisp: ' Santiago ',
        },
      ],
    });

    await expect(findTicker('  copec ')).resolves.toEqual({
      symbol: 'COPEC.SN',
      name: 'Empresas Copec S.A.',
      kind: 'EQUITY',
      exchange: 'Santiago',
    });
  });

  it('[SUCCESS] falls back to the short name, then to the symbol', async () => {
    serve({
      quotes: [{ symbol: 'AAA', quoteType: 'ETF', shortname: 'Short' }],
    });
    expect((await findTicker('a')).name).toBe('Short');

    serve({ quotes: [{ symbol: 'BBB', quoteType: 'INDEX' }] });
    await expect(findTicker('b')).resolves.toMatchObject({
      name: 'BBB',
      exchange: '',
    });
  });

  it('[SUCCESS] keeps the answer for a while, whatever the case of the text', async () => {
    serve({ quotes: [{ symbol: 'AAPL', quoteType: 'EQUITY' }] });

    await findTicker('AAPL');
    await findTicker('aapl');

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});

describe('getQuote', () => {
  const chart = (meta: Record<string, unknown>) => ({
    chart: { result: [{ meta }] },
  });

  it.each([
    ['no result', { chart: { result: [] } }],
    ['no chart', {}],
    ['no price', chart({ regularMarketTime: 1 })],
    ['no time', chart({ regularMarketPrice: 5 })],
  ])('[ERROR] fails when Yahoo sends %s', async (_, body) => {
    serve(body);

    await expect(getQuote(ticker)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the request fails', async () => {
    serve(new HttpError(429));

    await expect(getQuote(ticker)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] reads the price, ranges and the time of the last price', async () => {
    serve(
      chart({
        currency: 'CLP',
        longName: 'Empresas Copec S.A.',
        instrumentType: 'EQUITY',
        fullExchangeName: 'Santiago',
        regularMarketPrice: 6500,
        regularMarketTime: 1794150000,
        chartPreviousClose: 6400,
        regularMarketDayHigh: 6600,
        regularMarketDayLow: 6300,
        fiftyTwoWeekHigh: 7000,
        fiftyTwoWeekLow: 5000,
        regularMarketVolume: 12345,
      }),
    );

    await expect(getQuote(ticker)).resolves.toEqual({
      symbol: 'COPEC.SN',
      name: 'Empresas Copec S.A.',
      kind: 'EQUITY',
      exchange: 'Santiago',
      currency: 'CLP',
      price: 6500,
      previousClose: 6400,
      dayHigh: 6600,
      dayLow: 6300,
      weekHigh52: 7000,
      weekLow52: 5000,
      volume: 12345,
      priceTime: '2026-11-08T15:00:00.000Z',
    });
  });

  it('[SUCCESS] falls back to what the search said when the chart has less', async () => {
    serve(chart({ regularMarketPrice: 5, regularMarketTime: 0 }));

    await expect(getQuote(ticker)).resolves.toMatchObject({
      name: 'Copec',
      kind: 'EQUITY',
      exchange: 'Santiago',
      currency: '',
      previousClose: undefined,
    });
  });

  it('[SUCCESS] keeps the quote for a minute', async () => {
    serve(chart({ regularMarketPrice: 5, regularMarketTime: 0 }));

    await getQuote(ticker);
    await getQuote(ticker);

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
