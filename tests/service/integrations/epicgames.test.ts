import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { getEpicFreeGames } from '../../../service/integrations/epicgames';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const window = (start: string, end: string, discount = 0) => ({
  promotionalOffers: [
    {
      startDate: start,
      endDate: end,
      discountSetting: { discountPercentage: discount },
    },
  ],
});

const element = (overrides: Record<string, unknown> = {}) => ({
  id: 'g1',
  title: 'Game',
  seller: { name: 'Studio' },
  keyImages: [
    { type: 'Thumbnail', url: 'https://img.test/thumb.png' },
    { type: 'OfferImageWide', url: 'https://img.test/wide.png' },
  ],
  offerMappings: [{ pageSlug: 'game-slug' }],
  price: { totalPrice: { fmtPrice: { originalPrice: '$19.99' } } },
  promotions: {
    promotionalOffers: [
      window('2026-11-05T15:00:00.000Z', '2026-11-12T15:00:00.000Z'),
    ],
    upcomingPromotionalOffers: [],
  },
  ...overrides,
});

const serve = (elements: unknown): void => {
  vi.spyOn(http, 'get').mockResolvedValue({
    data: { data: { Catalog: { searchStore: { elements } } } },
    status: 200,
    headers: new Headers(),
  });
};

beforeEach(() => {
  vi.restoreAllMocks();
  clearCache();
});

useLanguage(Language.SpanishLatam);

describe('getEpicFreeGames', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(503));

    await expect(getEpicFreeGames()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] gives nothing when the answer has no list of games', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: { oops: true },
      status: 200,
      headers: new Headers(),
    });

    await expect(getEpicFreeGames()).resolves.toEqual({
      now: [],
      upcoming: [],
    });
  });

  it('[SUCCESS] reads the synopsis, the developer and the publisher when Epic sends them', async () => {
    serve([
      element({
        description: '  A game about games.  ',
        customAttributes: [
          'junk',
          { key: 'developerName', value: ' Dev Studio ' },
          { key: 'publisherName', value: '' },
        ],
      }),
    ]);

    const { now } = await getEpicFreeGames();

    expect(now[0]).toMatchObject({
      description: 'A game about games.',
      developer: 'Dev Studio',
      publisher: undefined,
    });
  });

  it('[SUCCESS] reads the game that is free now, with its page and picture', async () => {
    serve([element()]);

    const { now, upcoming } = await getEpicFreeGames();

    expect(upcoming).toEqual([]);
    expect(now).toEqual([
      {
        id: 'g1',
        title: 'Game',
        seller: 'Studio',
        url: 'https://store.epicgames.com/es-MX/p/game-slug',
        imageUrl: 'https://img.test/wide.png',
        startsAt: Date.parse('2026-11-05T15:00:00.000Z'),
        endsAt: Date.parse('2026-11-12T15:00:00.000Z'),
        normalPrice: '$19.99',
      },
    ]);
    expect(http.get).toHaveBeenCalledWith(
      expect.stringContaining('freeGamesPromotions'),
      { params: { locale: 'es-MX', country: 'CL', allowCountries: 'CL' } },
    );
  });

  it('[SUCCESS] puts the games that end first first, and the upcoming by start', async () => {
    serve([
      element({ id: 'late', title: 'Late' }),
      element({
        id: 'early',
        title: 'Early',
        promotions: {
          promotionalOffers: [
            window('2026-11-01T00:00:00.000Z', '2026-11-08T00:00:00.000Z'),
          ],
          upcomingPromotionalOffers: [],
        },
      }),
      element({
        id: 'b',
        title: 'B',
        promotions: {
          promotionalOffers: [],
          upcomingPromotionalOffers: [
            window('2026-11-20T00:00:00.000Z', '2026-11-27T00:00:00.000Z'),
          ],
        },
      }),
      element({
        id: 'a',
        title: 'A',
        promotions: {
          promotionalOffers: [],
          upcomingPromotionalOffers: [
            window('2026-11-13T00:00:00.000Z', '2026-11-20T00:00:00.000Z'),
          ],
        },
      }),
    ]);

    const { now, upcoming } = await getEpicFreeGames();

    expect(now.map(game => game.id)).toEqual(['early', 'late']);
    expect(upcoming.map(game => game.id)).toEqual(['a', 'b']);
  });

  it('[SUCCESS] finds the page in the other places the store keeps it', async () => {
    serve([
      element({
        id: 'a',
        offerMappings: undefined,
        catalogNs: { mappings: [{ pageSlug: 'from-ns' }] },
      }),
      element({
        id: 'b',
        offerMappings: undefined,
        productSlug: 'from-product/home',
      }),
      element({ id: 'c', offerMappings: undefined, urlSlug: 'from-url' }),
      element({ id: 'd', offerMappings: undefined }),
    ]);

    const { now } = await getEpicFreeGames();
    const url = (id: string) => now.find(game => game.id === id)?.url;

    expect(url('a')).toBe('https://store.epicgames.com/es-MX/p/from-ns');
    expect(url('b')).toBe('https://store.epicgames.com/es-MX/p/from-product');
    expect(url('c')).toBe('https://store.epicgames.com/es-MX/p/from-url');
    expect(url('d')).toBeUndefined();
  });

  it('[SUCCESS] ignores discounts that are not free, odd data and broken dates', async () => {
    serve([
      'junk',
      element({
        id: 'half',
        promotions: {
          promotionalOffers: [
            window('2026-11-05T15:00:00.000Z', '2026-11-12T15:00:00.000Z', 50),
          ],
        },
      }),
      element({ id: undefined }),
      element({ title: undefined }),
      element({
        id: 'bad-date',
        promotions: { promotionalOffers: [window('soon', 'later')] },
      }),
      element({ id: 'no-promotions', promotions: null }),
      element({ id: 'odd-groups', promotions: { promotionalOffers: 'nope' } }),
      element({
        id: 'no-images',
        keyImages: 'nope',
        seller: undefined,
        price: undefined,
      }),
    ]);

    const { now } = await getEpicFreeGames();

    expect(now).toHaveLength(1);
    expect(now[0]).toMatchObject({
      id: 'no-images',
      imageUrl: undefined,
      seller: undefined,
      normalPrice: undefined,
    });
  });

  it('[SUCCESS] ignores a free window that comes without dates', async () => {
    serve([
      element({
        promotions: {
          promotionalOffers: [
            {
              promotionalOffers: [
                { discountSetting: { discountPercentage: 0 } },
              ],
            },
          ],
        },
      }),
    ]);

    const { now } = await getEpicFreeGames();

    expect(now).toEqual([]);
  });

  it('[SUCCESS] remembers the answer for a while', async () => {
    serve([element()]);

    await getEpicFreeGames();
    await getEpicFreeGames();

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
