/** Data of the justwatch embeds, ready to show. */

/** What the `/justwatch` embed shows about a movie or series. */
export interface MovieEmbedData {
  /** Embed title (`¿Dónde ver …?`). */
  title: string;
  /** Platforms where the title can be watched, or a note saying there are none. */
  description: string;
  /** Poster image URL, when JustWatch has one. */
  poster?: string;
  /** Link to the title on JustWatch. */
  website: string;
}
