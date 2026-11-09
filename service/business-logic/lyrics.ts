import { NotFoundError } from '../helper/errors';
import { searchLyrics } from '../integrations/lrclib';
import type { LrclibSong } from '../integrations/types/lrclib.types';
import type { LyricsResult } from './types/lyrics.types';

/** Words that make a bracket of a title noise: `(Official Video)`, `[Lyrics]`... */
const NOISE_BRACKET =
  /\s*[([][^)\]]*(official|oficial|video|lyric|letra|audio|visuali[sz]er|clip|hd|4k|remaster)[^)\]]*[)\]]/gi;
const TOPIC_SUFFIX = / - Topic$/i;

/**
 * Cleans the title and the author a video has, which usually carry extra words.
 *
 * @param title - Title of the song as the platform shows it.
 * @param author - Channel or artist.
 * @returns What is worth searching.
 */
export function cleanSongName(
  title: string,
  author: string,
): { track: string; artist: string } {
  return {
    track: title
      .replace(NOISE_BRACKET, '')
      .replace(/\s*\|.*$/, '')
      .trim(),
    artist: author.replace(TOPIC_SUFFIX, '').trim(),
  };
}

const hasLyrics = (
  song: LrclibSong,
): song is LrclibSong & {
  plainLyrics: string;
} => Boolean(song.plainLyrics?.trim());

/**
 * Finds the lyrics of a song.
 *
 * @param search - A song (title and author, which are cleaned) or free text.
 * @returns The lyrics, or that the song is instrumental.
 * @throws {NotFoundError} When no lyrics are found.
 * @throws {UpstreamError} When the lyrics service fails.
 */
export async function findLyrics(
  search: { title: string; author: string } | { text: string },
): Promise<LyricsResult> {
  const query =
    'text' in search ? search : cleanSongName(search.title, search.author);

  let songs = await searchLyrics(query);
  // The exact search is picky: if it finds nothing, the same words as free text may.
  if (!songs.some(hasLyrics) && !songs.some(song => song.instrumental)) {
    songs = await searchLyrics({
      text: 'text' in query ? query.text : `${query.track} ${query.artist}`,
    });
  }

  const found = songs.find(hasLyrics);
  if (found) {
    return {
      title: found.trackName ?? 'Sin título',
      artist: found.artistName ?? 'Desconocido',
      lyrics: found.plainLyrics.trim(),
      instrumental: false,
    };
  }

  const instrumental = songs.find(song => song.instrumental);
  if (instrumental) {
    return {
      title: instrumental.trackName ?? 'Sin título',
      artist: instrumental.artistName ?? 'Desconocido',
      lyrics: '',
      instrumental: true,
    };
  }

  throw new NotFoundError('📝 No encontré la letra de esa canción.');
}
