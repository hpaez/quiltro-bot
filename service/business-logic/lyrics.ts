import { NotFoundError } from '../helper/errors';
import { searchLyrics } from '../integrations/lrclib';
import type {
  LrclibSong,
  LrclibSongSearch,
  LrclibSongWithLyrics,
} from '../integrations/types/lrclib.types';
import type { LyricsResult, LyricsSearch } from './types/lyrics.types';
import { t } from '../i18n/i18n';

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
export function cleanSongName(title: string, author: string): LrclibSongSearch {
  return {
    track: title
      .replace(NOISE_BRACKET, '')
      .replace(/\s*\|.*$/, '')
      .trim(),
    artist: author.replace(TOPIC_SUFFIX, '').trim(),
  };
}

/**
 * @param song - A song that LRCLIB found.
 * @returns Whether it has lyrics in plain text.
 */
const hasLyrics = (song: LrclibSong): song is LrclibSongWithLyrics =>
  Boolean(song.plainLyrics?.trim());

/**
 * Finds the lyrics of a song.
 *
 * @param search - A song (title and author, which are cleaned) or free text.
 * @returns The lyrics, or that the song is instrumental.
 * @throws {NotFoundError} When no lyrics are found.
 * @throws {UpstreamError} When the lyrics service fails.
 */
export async function findLyrics(search: LyricsSearch): Promise<LyricsResult> {
  const query =
    'text' in search ? search : cleanSongName(search.title, search.author);

  let songs = await searchLyrics(query);
  if (!songs.some(hasLyrics) && !songs.some(song => song.instrumental)) {
    songs = await searchLyrics({
      text: 'text' in query ? query.text : `${query.track} ${query.artist}`,
    });
  }

  const found = songs.find(hasLyrics);
  if (found) {
    return {
      title: found.trackName ?? t({ id: 'music.untitled' }),
      artist: found.artistName ?? t({ id: 'music.unknownArtist' }),
      lyrics: found.plainLyrics.trim(),
      instrumental: false,
    };
  }

  const instrumental = songs.find(song => song.instrumental);
  if (instrumental) {
    return {
      title: instrumental.trackName ?? t({ id: 'music.untitled' }),
      artist: instrumental.artistName ?? t({ id: 'music.unknownArtist' }),
      lyrics: '',
      instrumental: true,
    };
  }

  throw new NotFoundError(t({ id: 'music.lyricsNotFound' }));
}
