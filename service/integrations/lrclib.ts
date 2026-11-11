import { http } from '../helper/http';
import { isRecord, stringOf } from '../helper/guards';
import { callUpstream } from '../helper/upstream';
import type { LrclibSong } from './types/lrclib.types';

const SEARCH_URL = 'https://lrclib.net/api/search';

/**
 * Searches the lyrics of a song in LRCLIB (free, no key).
 *
 * @param search - Song and artist, or free text.
 * @returns The matches, best first (they may have no lyrics).
 * @throws {UpstreamError} When LRCLIB fails.
 */
export async function searchLyrics(
  search: { track: string; artist: string } | { text: string },
): Promise<LrclibSong[]> {
  const params =
    'text' in search
      ? { q: search.text }
      : // eslint-disable-next-line camelcase
        { track_name: search.track, artist_name: search.artist };

  const data = await callUpstream(
    'LRCLIB search',
    '🛠️ El servicio de letras no me respondió.',
    async () => (await http.get<unknown>(SEARCH_URL, { params })).data,
  );

  if (!Array.isArray(data)) {
    return [];
  }
  return data.filter(isRecord).map(song => ({
    trackName: stringOf(song.trackName),
    artistName: stringOf(song.artistName),
    instrumental: song.instrumental === true,
    plainLyrics: stringOf(song.plainLyrics) ?? null,
  }));
}
