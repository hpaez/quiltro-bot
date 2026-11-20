import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanSongName,
  findLyrics,
} from '../../../service/business-logic/lyrics';
import { NotFoundError } from '../../../service/helper/errors';
import { searchLyrics } from '../../../service/integrations/lrclib';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/lrclib');

const withLyrics = {
  trackName: 'Song',
  artistName: 'Band',
  plainLyrics: ' la la ',
};

beforeEach(() => {
  vi.resetAllMocks();
});

useLanguage(Language.SpanishLatam);

describe('cleanSongName', () => {
  it('[SUCCESS] drops the noise of a video title and the Topic suffix', () => {
    expect(
      cleanSongName('Song (Official Video) [4K] | Band', 'Band - Topic'),
    ).toEqual({ track: 'Song', artist: 'Band' });
  });

  it('[SUCCESS] keeps brackets that are part of the title', () => {
    expect(cleanSongName('Song (feat. Someone)', 'Band')).toEqual({
      track: 'Song (feat. Someone)',
      artist: 'Band',
    });
  });
});

describe('findLyrics', () => {
  it('[ERROR] says so when nothing has lyrics', async () => {
    vi.mocked(searchLyrics).mockResolvedValue([{ trackName: 'Song' }]);

    await expect(findLyrics({ text: 'x' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] finds the lyrics of a song with its cleaned name', async () => {
    vi.mocked(searchLyrics).mockResolvedValue([withLyrics]);

    const result = await findLyrics({
      title: 'Song (Official Video)',
      author: 'Band - Topic',
    });

    expect(searchLyrics).toHaveBeenCalledWith({
      track: 'Song',
      artist: 'Band',
    });
    expect(result).toEqual({
      title: 'Song',
      artist: 'Band',
      lyrics: 'la la',
      instrumental: false,
    });
  });

  it('[SUCCESS] tries the same words as free text when the exact search finds nothing', async () => {
    vi.mocked(searchLyrics)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([withLyrics]);

    await findLyrics({ title: 'Song', author: 'Band' });

    expect(searchLyrics).toHaveBeenLastCalledWith({ text: 'Song Band' });
  });

  it('[SUCCESS] repeats a free text search as it is', async () => {
    vi.mocked(searchLyrics)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([withLyrics]);

    await findLyrics({ text: 'my words' });

    expect(searchLyrics).toHaveBeenLastCalledWith({ text: 'my words' });
  });

  it('[SUCCESS] says that an instrumental has no lyrics', async () => {
    vi.mocked(searchLyrics).mockResolvedValue([
      {
        trackName: 'Tune',
        artistName: 'Band',
        instrumental: true,
        plainLyrics: null,
      },
    ]);

    await expect(findLyrics({ text: 'tune' })).resolves.toEqual({
      title: 'Tune',
      artist: 'Band',
      lyrics: '',
      instrumental: true,
    });
  });

  it('[SUCCESS] fills in what the service does not tell', async () => {
    vi.mocked(searchLyrics).mockResolvedValueOnce([{ plainLyrics: 'la' }]);
    await expect(findLyrics({ text: 'x' })).resolves.toMatchObject({
      title: 'Sin título',
      artist: 'Desconocido',
    });

    vi.mocked(searchLyrics).mockResolvedValueOnce([{ instrumental: true }]);
    await expect(findLyrics({ text: 'x' })).resolves.toMatchObject({
      title: 'Sin título',
      artist: 'Desconocido',
      instrumental: true,
    });
  });
});
