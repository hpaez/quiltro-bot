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
