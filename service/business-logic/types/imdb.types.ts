/** Data of the imdb embeds, ready to show. */

import type { MarketEmbedField } from './market.types';

/** What the `/imdb` embed shows about a movie or series. */
export interface ImdbEmbedData {
  /** Title with its year (`Inception (2010)`). */
  title: string;
  /** Page of the title on IMDb. */
  url: string;
  /** Plot in Spanish; missing when it could not be found. */
  description?: string;
  /** Poster, when IMDb has one. */
  poster?: string;
  fields: MarketEmbedField[];
  /** Page of the title on JustWatch, when it was found there. */
  justWatchUrl?: string;
}
