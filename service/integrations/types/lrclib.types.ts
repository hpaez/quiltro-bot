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
