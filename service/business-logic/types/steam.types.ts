/** Data of the steam embeds, ready to show. */

/** What the `/steam` embed shows about a game or software. */
export interface SteamGameEmbedData {
  /** Name of the game. */
  title: string;
  /** Short description of the store page. */
  description: string;
  /** Price label, with the discount when there is one. */
  price: string;
  /** Genres separated by commas (`N/D` when unknown). */
  genres: string;
  /** Developers separated by commas (`N/D` when unknown). */
  developers: string;
  /** Publishers separated by commas (`N/D` when unknown). */
  publishers: string;
  /** Banner image URL, when Steam has one. */
  poster?: string;
  /** Link to the store page. */
  website: string;
}
