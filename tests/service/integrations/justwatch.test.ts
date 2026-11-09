import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  searchDetails,
  searchTitles,
} from '../../../service/integrations/justwatch';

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

  it('[SUCCESS] gives nothing when JustWatch finds nothing', async () => {
    serve({});
    await expect(searchTitles({ count: 1, query: 'x' })).resolves.toEqual([]);

    serve({ data: {} });
    await expect(searchTitles({ count: 1, query: 'x' })).resolves.toEqual([]);
  });

  it('[SUCCESS] reads the titles with a full poster link and unique platforms', async () => {
    serve(
      edges({
        content: {
          title: 'Fight Club',
          fullPath: '/cl/pelicula/fight-club',
          originalReleaseYear: 1999,
          posterUrl: '/poster/1/s592.jpg',
        },
        offers: [
          { package: { clearName: 'Netflix' } },
          { package: { clearName: 'Max' } },
          { package: { clearName: 'Netflix' } },
        ],
      }),
    );

    await expect(
      searchTitles({ count: 1, query: 'fight club' }),
    ).resolves.toEqual([
      {
        title: 'Fight Club',
        fullPath: '/cl/pelicula/fight-club',
        posterUrl: 'https://images.justwatch.com/poster/1/s592.jpg',
        releaseYear: 1999,
        providers: ['Netflix', 'Max'],
      },
    ]);
  });

  it('[SUCCESS] leaves out the poster and year that come as null, and has no platforms without offers', async () => {
    serve(
      edges({
        content: {
          title: 'Obscure',
          fullPath: '/x',
          originalReleaseYear: null,
          posterUrl: null,
        },
        offers: null,
      }),
    );

    await expect(searchTitles({ count: 1, query: 'obscure' })).resolves.toEqual(
      [
        {
          title: 'Obscure',
          fullPath: '/x',
          posterUrl: undefined,
          releaseYear: undefined,
          providers: [],
        },
      ],
    );
  });

  it('[SUCCESS] asks for Chile and the count', async () => {
    serve(edges());

    await searchTitles({ count: 3, query: 'dune' });

    expect(vi.mocked(http.post).mock.calls[0]?.[1]).toMatchObject({
      operationName: 'SearchTitles',
      variables: { country: 'CL', first: 3, filter: { searchQuery: 'dune' } },
    });
  });
});

describe('searchDetails', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(
      searchDetails({ count: 1, query: 'x' }),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] gives nothing when JustWatch finds nothing', async () => {
    serve({});

    await expect(searchDetails({ count: 1, query: 'x' })).resolves.toEqual([]);
  });

  it('[SUCCESS] reads score, length, genres and tells movies from series', async () => {
    serve(
      edges(
        {
          __typename: 'Movie',
          content: {
            fullPath: '/m',
            shortDescription: 'Plot',
            runtime: 139,
            genres: [{ translation: 'Drama' }, { translation: null }, {}],
            externalIds: { imdbId: 'tt0137523' },
            scoring: { imdbScore: 8.8, imdbVotes: 2400000 },
          },
        },
        { __typename: 'Show', content: { fullPath: '/s' } },
      ),
    );

    await expect(searchDetails({ count: 2, query: 'fight' })).resolves.toEqual([
      {
        imdbId: 'tt0137523',
        kind: 'movie',
        fullPath: '/m',
        description: 'Plot',
        runtimeMinutes: 139,
        genres: ['Drama'],
        imdbScore: 8.8,
        imdbVotes: 2400000,
      },
      {
        imdbId: undefined,
        kind: 'series',
        fullPath: '/s',
        description: undefined,
        runtimeMinutes: undefined,
        genres: [],
        imdbScore: undefined,
        imdbVotes: undefined,
      },
    ]);
  });

  it('[SUCCESS] keeps the answer for a while, whatever the case', async () => {
    serve(edges());

    await searchDetails({ count: 1, query: 'Dune' });
    await searchDetails({ count: 1, query: ' dune ' });

    expect(http.post).toHaveBeenCalledTimes(1);
  });
});
