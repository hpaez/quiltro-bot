import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getMovieStreaming } from '../../../service/business-logic/justwatch';
import { searchTitles } from '../../../service/integrations/justwatch';

vi.mock('../../../service/integrations/justwatch');

const movie = (overrides: Record<string, unknown> = {}) => ({
  title: 'Fight Club',
  fullPath: '/cl/pelicula/fight-club',
  posterUrl: 'https://images.justwatch.com/poster.jpg',
  releaseYear: 1999,
  providers: ['Netflix', 'Max'],
  ...overrides,
});

beforeEach(() => {
  vi.mocked(searchTitles).mockResolvedValue([movie()]);
});

describe('getMovieStreaming', () => {
  it('[ERROR] says nothing was found, with a gif tag, when there is no title', async () => {
    vi.mocked(searchTitles).mockResolvedValue([]);

    const error = await getMovieStreaming('zzz').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(NotFoundError);
    expect((error as NotFoundError).message).toContain('**zzz**');
    expect((error as NotFoundError).gifTag).toBe('movie popcorn confused');
  });

  it('[ERROR] lets a failure of JustWatch go through', async () => {
    vi.mocked(searchTitles).mockRejectedValue(new UpstreamError('down'));

    await expect(getMovieStreaming('x')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] lists the platforms with the year and a link', async () => {
    await expect(getMovieStreaming('fight club')).resolves.toEqual({
      title: '¿Dónde ver Fight Club?',
      description: 'Puedes ver Fight Club (1999) en: Netflix, Max.',
      poster: 'https://images.justwatch.com/poster.jpg',
      website: 'https://www.justwatch.com/cl/pelicula/fight-club',
    });
    expect(searchTitles).toHaveBeenCalledWith({
      count: 1,
      query: 'fight club',
    });
  });

  it('[SUCCESS] leaves the year out when it is unknown', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({ releaseYear: undefined }),
    ]);

    expect((await getMovieStreaming('x')).description).toBe(
      'Puedes ver Fight Club en: Netflix, Max.',
    );
  });

  it('[SUCCESS] says it is on no platform when there are none', async () => {
    vi.mocked(searchTitles).mockResolvedValue([movie({ providers: [] })]);

    expect((await getMovieStreaming('x')).description).toBe(
      'No se encontró Fight Club en ninguna plataforma de streaming.',
    );
  });
});
