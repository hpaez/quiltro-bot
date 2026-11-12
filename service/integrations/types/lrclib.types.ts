/** A song of LRCLIB, the free database of lyrics. */
export interface LrclibSong {
  /** The track name of the song. */
  trackName?: string;
  /** The album name, if it has one. */
  artistName?: string;
  /** The album name, if it has one. */
  instrumental?: boolean;
  /** The lyrics as plain text, without the times. */
  plainLyrics?: string | null;
}

/** A search by song and artist. */
export interface LrclibSongSearch {
  /** Name of the song. */
  track: string;
  /** Who sings it. */
  artist: string;
}

/** A search by free text. */
export interface LrclibTextSearch {
  /** Anything: part of the title, the artist or both. */
  text: string;
}

/** What to look for in LRCLIB: a song and its artist, or free text. */
export type LrclibSearch = LrclibSongSearch | LrclibTextSearch;

/** A song of LRCLIB that has its lyrics in plain text. */
export interface LrclibSongWithLyrics extends LrclibSong {
  /** The lyrics, one line per verse. */
  plainLyrics: string;
}
