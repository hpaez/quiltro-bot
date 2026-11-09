import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getImdb } from '../../../service/business-logic/imdb';
import { findTitle } from '../../../service/integrations/imdb';
import { searchDetails } from '../../../service/integrations/justwatch';

vi.mock('../../../service/integrations/imdb');
vi.mock('../../../service/integrations/justwatch');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const title = {
  id: 'tt0137523',
  name: 'Fight Club',
  year: 1999,
  cast: 'Brad Pitt, Edward Norton',
  poster: 'https://m.media-amazon.com/x.jpg',
};

const details = (overrides: Record<string, unknown> = {}) => ({
  imdbId: 'tt0137523',
  kind: 'movie',
  fullPath: '/cl/pelicula/fight-club',
  description: 'Un oficinista insomne conoce a un vendedor de jabón.',
  runtimeMinutes: 139,
  genres: ['Drama', 'Suspenso'],
  imdbScore: 8.8,
  imdbVotes: 2400000,
  ...overrides,
});

const field = (result: Awaited<ReturnType<typeof getImdb>>, name: string) =>
  result.fields.find(item => item.name === name);

beforeEach(() => {
  vi.mocked(findTitle).mockResolvedValue(title);
  vi.mocked(searchDetails).mockResolvedValue([details()] as never);
});

describe('getImdb', () => {
  it('[ERROR] lets the not found error of IMDb go through', async () => {
    vi.mocked(findTitle).mockRejectedValue(new NotFoundError('nothing'));

    await expect(getImdb('zzz')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] lets an unexpected error of JustWatch go through', async () => {
    vi.mocked(searchDetails).mockRejectedValue(new TypeError('bug'));

    await expect(getImdb('fight club')).rejects.toBeInstanceOf(TypeError);
  });

  it('[SUCCESS] shows the title with year, link, poster and plot', async () => {
    const result = await getImdb('fight club');

    expect(result).toMatchObject({
      title: 'Fight Club (1999)',
      url: 'https://www.imdb.com/title/tt0137523/',
      poster: 'https://m.media-amazon.com/x.jpg',
      description: 'Un oficinista insomne conoce a un vendedor de jabón.',
      justWatchUrl: 'https://www.justwatch.com/cl/pelicula/fight-club',
    });
  });

  it('[SUCCESS] fills the fields with score, kind, length, genres and cast', async () => {
    const result = await getImdb('fight club');

    expect(field(result, 'Puntaje')).toEqual({
      name: 'Puntaje',
      value: '⭐ **8,8** / 10 · 2.400.000 votos',
      inline: true,
    });
    expect(field(result, 'Tipo')?.value).toBe('Película');
    expect(field(result, 'Duración')?.value).toBe('2 h 19 min');
    expect(field(result, 'Géneros')).toMatchObject({
      value: 'Drama, Suspenso',
      inline: false,
    });
    expect(field(result, 'Reparto')?.value).toBe('Brad Pitt, Edward Norton');
  });

  it('[SUCCESS] picks the details by IMDb id, not by name', async () => {
    vi.mocked(searchDetails).mockResolvedValue([
      details({ imdbId: 'tt9999999', fullPath: '/other' }),
      details(),
    ] as never);

    expect((await getImdb('fight club')).justWatchUrl).toBe(
      'https://www.justwatch.com/cl/pelicula/fight-club',
    );
  });

  it('[SUCCESS] shows only what IMDb knows when JustWatch has no such title', async () => {
    vi.mocked(searchDetails).mockResolvedValue([
      details({ imdbId: 'tt1' }),
    ] as never);

    const result = await getImdb('fight club');

    expect(result.description).toBeUndefined();
    expect(result.justWatchUrl).toBeUndefined();
    expect(result.fields.map(item => item.name)).toEqual(['Reparto']);
  });

  it('[SUCCESS] shows only what IMDb knows when JustWatch fails', async () => {
    vi.mocked(searchDetails).mockRejectedValue(new UpstreamError('down'));

    const result = await getImdb('fight club');

    expect(result.title).toBe('Fight Club (1999)');
    expect(result.justWatchUrl).toBeUndefined();
  });

  it('[SUCCESS] leaves the year out of the title when it is unknown', async () => {
    vi.mocked(findTitle).mockResolvedValue({ ...title, year: undefined });

    expect((await getImdb('x')).title).toBe('Fight Club');
  });

  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [148, '2 h 28 min'],
  ])('[SUCCESS] writes %i minutes as "%s"', async (runtimeMinutes, text) => {
    vi.mocked(searchDetails).mockResolvedValue([
      details({ runtimeMinutes }),
    ] as never);

    expect(field(await getImdb('x'), 'Duración')?.value).toBe(text);
  });

  it('[SUCCESS] says the length is per episode for a series', async () => {
    vi.mocked(searchDetails).mockResolvedValue([
      details({ kind: 'series', runtimeMinutes: 45 }),
    ] as never);

    const result = await getImdb('x');

    expect(field(result, 'Tipo')?.value).toBe('Serie');
    expect(field(result, 'Duración')?.value).toBe('45 min por episodio');
  });

  it('[SUCCESS] leaves out the fields that are not known', async () => {
    vi.mocked(findTitle).mockResolvedValue({ ...title, cast: undefined });
    vi.mocked(searchDetails).mockResolvedValue([
      details({
        imdbScore: undefined,
        runtimeMinutes: 0,
        genres: [],
        description: undefined,
      }),
    ] as never);

    const result = await getImdb('x');

    expect(result.fields.map(item => item.name)).toEqual(['Tipo']);
    expect(result.description).toBeUndefined();
  });

  it('[SUCCESS] shows the score without votes when they are unknown', async () => {
    vi.mocked(searchDetails).mockResolvedValue([
      details({ imdbVotes: undefined }),
    ] as never);

    expect(field(await getImdb('x'), 'Puntaje')?.value).toBe('⭐ **8,8** / 10');
  });

  it('[SUCCESS] shortens a very long plot', async () => {
    vi.mocked(searchDetails).mockResolvedValue([
      details({ description: 'palabra '.repeat(200) }),
    ] as never);

    expect((await getImdb('x')).description?.length).toBeLessThanOrEqual(400);
  });
});
