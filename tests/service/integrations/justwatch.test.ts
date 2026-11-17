import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { searchTitles } from '../../../service/integrations/justwatch';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown): void => {
  vi.spyOn(http, 'post').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

const edges = (...nodes: unknown[]) => ({
  data: { popularTitles: { edges: nodes.map(node => ({ node })) } },
});

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

describe('searchTitles', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(searchTitles({ count: 1, query: 'x' })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] turns a rejected query into an UpstreamError', async () => {
    serve({ errors: [{ message: 'bad query' }] });

    await expect(searchTitles({ count: 1, query: 'x' })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] turns a rejected query without message into an UpstreamError', async () => {
    serve({ errors: [{}] });

    await expect(searchTitles({ count: 1, query: 'x' })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[SUCCESS] gives nothing when JustWatch finds nothing', async () => {
    serve({});
    await expect(searchTitles({ count: 1, query: 'x' })).resolves.toEqual([]);

    serve({ data: {} });
    await expect(searchTitles({ count: 1, query: 'x' })).resolves.toEqual([]);
  });

  it('[SUCCESS] reads everything JustWatch knows about a series', async () => {
    serve(
      edges({
        __typename: 'Show',
        totalSeasonCount: 5,
        content: {
          title: 'Breaking Bad',
          originalTitle: 'Breaking Bad',
          fullPath: '/cl/serie/breaking-bad',
          originalReleaseYear: 2008,
          posterUrl: '/poster/1/s592/bb.jpg',
          backdrops: [{ backdropUrl: '/backdrop/2/s1440/bb.jpg' }, {}],
          shortDescription: 'Un profesor de química.',
          runtime: 47,
          ageCertification: '18',
          productionCountries: ['US'],
          genres: [{ translation: 'Drama' }, { translation: null }, {}],
          scoring: { jwRating: 0.98, tomatoMeter: 96, certifiedFresh: true },
          credits: [
            { role: 'ACTOR', name: 'Bryan Cranston' },
            { role: 'DIRECTOR', name: 'Vince Gilligan' },
            { role: 'ACTOR', name: 'Aaron Paul' },
            { role: 'ACTOR', name: 'Bryan Cranston' },
            { role: 'ACTOR', name: null },
          ],
        },
        offers: [
          {
            monetizationType: 'FLATRATE',
            standardWebURL: 'https://netflix.com/1',
            retailPrice: null,
            retailPriceValue: null,
            package: { clearName: 'Netflix' },
          },
          {
            monetizationType: 'BUY',
            standardWebURL: 'https://prime.com/1',
            retailPrice: '129.320 CLP',
            retailPriceValue: 129320,
            package: { clearName: 'Amazon Video' },
          },
          {
            monetizationType: null,
            standardWebURL: 'https://x.com',
            package: { clearName: 'X' },
          },
          { monetizationType: 'RENT', package: { clearName: 'No link' } },
        ],
      }),
    );

    await expect(
      searchTitles({ count: 1, query: 'breaking bad' }),
    ).resolves.toEqual([
      {
        kind: 'series',
        title: 'Breaking Bad',
        originalTitle: 'Breaking Bad',
        fullPath: '/cl/serie/breaking-bad',
        posterUrl: 'https://images.justwatch.com/poster/1/s592/bb.jpg',
        backdropUrl: 'https://images.justwatch.com/backdrop/2/s1440/bb.jpg',
        releaseYear: 2008,
        description: 'Un profesor de química.',
        runtimeMinutes: 47,
        seasons: 5,
        ageCertification: '18',
        countries: ['US'],
        genres: ['Drama'],
        jwRating: 0.98,
        tomatoMeter: 96,
        certifiedFresh: true,
        directors: ['Vince Gilligan'],
        cast: ['Bryan Cranston', 'Aaron Paul'],
        offers: [
          {
            type: 'FLATRATE',
            platform: 'Netflix',
            url: 'https://netflix.com/1',
            price: undefined,
            priceValue: undefined,
          },
          {
            type: 'BUY',
            platform: 'Amazon Video',
            url: 'https://prime.com/1',
            price: '129.320 CLP',
            priceValue: 129320,
          },
        ],
      },
    ]);
  });

  it('[SUCCESS] leaves out what comes as null and keeps only five actors', async () => {
    serve(
      edges({
        __typename: 'Movie',
        content: {
          title: 'Obscure',
          fullPath: '/x',
          originalReleaseYear: null,
          posterUrl: null,
          backdrops: null,
          scoring: null,
          credits: ['A', 'B', 'C', 'D', 'E', 'F'].map(name => ({
            role: 'ACTOR',
            name,
          })),
        },
        offers: null,
      }),
    );

    await expect(searchTitles({ count: 1, query: 'obscure' })).resolves.toEqual(
      [
        {
          kind: 'movie',
          title: 'Obscure',
          originalTitle: undefined,
          fullPath: '/x',
          posterUrl: undefined,
          backdropUrl: undefined,
          releaseYear: undefined,
          description: undefined,
          runtimeMinutes: undefined,
          seasons: undefined,
          ageCertification: undefined,
          countries: [],
          genres: [],
          jwRating: undefined,
          tomatoMeter: undefined,
          certifiedFresh: false,
          directors: [],
          cast: ['A', 'B', 'C', 'D', 'E'],
          offers: [],
        },
      ],
    );
  });

  it('[SUCCESS] has no directors or cast when JustWatch sends no credits', async () => {
    serve(
      edges({
        __typename: 'Movie',
        content: { title: 'Nobody', fullPath: '/n', credits: null },
        offers: null,
      }),
    );

    const [title] = await searchTitles({ count: 1, query: 'nobody' });

    expect(title).toMatchObject({ directors: [], cast: [] });
  });

  it('[SUCCESS] asks for Chile and the count', async () => {
    serve(edges());

    await searchTitles({ count: 3, query: 'dune' });

    expect(vi.mocked(http.post).mock.calls[0]?.[1]).toMatchObject({
      operationName: 'SearchTitles',
      variables: { country: 'CL', first: 3, filter: { searchQuery: 'dune' } },
    });
    expect(vi.mocked(http.post).mock.calls[0]?.[1]).toMatchObject({
      query: expect.stringContaining(
        'fragment TitleFields on MovieOrShowContent',
      ) as unknown,
    });
  });
});
