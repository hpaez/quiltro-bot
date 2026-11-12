import type { LrclibTextSearch } from '../../integrations/types/lrclib.types';

/** The lyrics of a song. */
export interface LyricsResult {
  /** The title of the song. */
  title: string;
  /** The artist of the song. */
  artist: string;
  /** Plain text, empty for an instrumental. */
  lyrics: string;
  /** Whether the song is instrumental. */
  instrumental: boolean;
}

/** A song as a platform names it, before cleaning its title and author. */
export interface SongName {
  /** Title of the song as the platform shows it. */
  title: string;
  /** Channel or artist. */
  author: string;
}

/** What to find the lyrics of: a song, or free text. */
export type LyricsSearch = SongName | LrclibTextSearch;
