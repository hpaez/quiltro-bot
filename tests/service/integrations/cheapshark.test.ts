import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { getSteamDeals } from '../../../service/integrations/cheapshark';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockResolvedValue({
    data,
    status: 200,
    headers: new Headers(),
  });
};

const deal = (overrides: Record<string, unknown> = {}) => ({
  title: 'Cool Game',
  dealID: 'abc/def',
  salePrice: '4.99',
  normalPrice: '19.99',
  savings: '75.037519',
  steamAppID: '12345',
  metacriticScore: '88',
  steamRatingText: 'Very Positive',
  steamRatingPercent: '92',
  steamRatingCount: '12345',
  thumb: 'https://img.test/thumb.jpg',
  ...overrides,
});

beforeEach(() => {
  vi.restoreAllMocks();
  clearCache();
});

describe('getSteamDeals', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(
      getSteamDeals({ maxPrice: 15, limit: 8 }),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] gives nothing when the answer is not a list', async () => {
    serve({ message: 'nope' });

    await expect(getSteamDeals({ maxPrice: 15, limit: 8 })).resolves.toEqual(
      [],
    );
  });

  it('[SUCCESS] asks Steam for deals up to the price', async () => {
    serve([]);

    await getSteamDeals({ maxPrice: 20, limit: 5 });

    expect(http.get).toHaveBeenCalledWith(
      'https://www.cheapshark.com/api/1.0/deals',
      {
        params: {
          storeID: 1,
          upperPrice: 20,
          pageSize: 5,
          onSale: 1,
          sortBy: 'Deal Rating',
        },
      },
    );
  });

  it('[SUCCESS] reads the deals and links to the Steam page', async () => {
    serve([deal()]);

    await expect(getSteamDeals({ maxPrice: 15, limit: 8 })).resolves.toEqual([
      {
        title: 'Cool Game',
        salePrice: 4.99,
        normalPrice: 19.99,
        savings: 75,
        steamAppId: '12345',
        url: 'https://store.steampowered.com/app/12345',
        thumbnailUrl: 'https://img.test/thumb.jpg',
        metacriticScore: 88,
        ratingText: 'Very Positive',
        ratingPercent: 92,
        ratingCount: 12345,
      },
    ]);
  });

  it('[SUCCESS] links to the redirect when there is no Steam id, and drops what is incomplete', async () => {
    serve([
      deal({
        steamAppID: undefined,
        metacriticScore: '0',
        savings: undefined,
        steamRatingCount: '0',
      }),
      deal({ title: undefined }),
      deal({ dealID: undefined }),
      deal({ salePrice: 'free' }),
      deal({ normalPrice: undefined }),
      'junk',
    ]);

    const deals = await getSteamDeals({ maxPrice: 15, limit: 8 });

    expect(deals).toHaveLength(1);
    expect(deals[0]).toMatchObject({
      steamAppId: undefined,
      url: 'https://www.cheapshark.com/redirect?dealID=abc%2Fdef',
      metacriticScore: undefined,
      savings: 0,
      ratingPercent: undefined,
      ratingCount: undefined,
    });
  });

  it('[SUCCESS] accepts prices that already are numbers', async () => {
    serve([deal({ salePrice: 3, normalPrice: 6 })]);

    await expect(
      getSteamDeals({ maxPrice: 15, limit: 8 }),
    ).resolves.toMatchObject([{ salePrice: 3, normalPrice: 6 }]);
  });
});
