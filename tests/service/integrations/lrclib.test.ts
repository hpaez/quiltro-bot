import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { searchLyrics } from '../../../service/integrations/lrclib';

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

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('searchLyrics', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(searchLyrics({ text: 'x' })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] gives nothing when the answer is not a list', async () => {
    serve({ message: 'nope' });

    await expect(searchLyrics({ text: 'x' })).resolves.toEqual([]);
  });

  it('[SUCCESS] searches by song and artist', async () => {
    serve([]);

    await searchLyrics({ track: 'Song', artist: 'Band' });

    expect(http.get).toHaveBeenCalledWith('https://lrclib.net/api/search', {
      params: { track_name: 'Song', artist_name: 'Band' },
    });
  });

  it('[SUCCESS] searches by free text and reads the songs, ignoring junk', async () => {
    serve([
      {
        trackName: 'A',
        artistName: 'B',
        plainLyrics: 'la la',
        instrumental: false,
      },
      { instrumental: true },
      'junk',
    ]);

    const songs = await searchLyrics({ text: 'a b' });

    expect(http.get).toHaveBeenCalledWith('https://lrclib.net/api/search', {
      params: { q: 'a b' },
    });
    expect(songs).toEqual([
      {
        trackName: 'A',
        artistName: 'B',
        plainLyrics: 'la la',
        instrumental: false,
      },
      {
        trackName: undefined,
        artistName: undefined,
        plainLyrics: null,
        instrumental: true,
      },
    ]);
  });
});
