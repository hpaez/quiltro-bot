/*
 * JustWatch payload. Only the fields Jarvis reads are typed, with the names
 * the API uses (snake_case).
 */

/** A way of watching a title (rent, buy, subscription…) on one platform. */
export interface JustWatchOffer {
  /** Id of the platform; see `JUSTWATCH_PROVIDERS` for the names. */
  provider_id: number;
}

/** A movie or series found on JustWatch. */
export interface JustWatchItem {
  /** Title in the requested language. */
  title: string;
  /** Path of the title page on JustWatch. */
  full_path: string;
  /** Path of the poster, with a `{profile}` placeholder for the image size. */
  poster?: string;
  /** Year the title was released. */
  original_release_year?: number;
  /** Platforms where the title can be watched. */
  offers?: JustWatchOffer[];
}

/** Response of the JustWatch title search. */
export interface JustWatchSearchResponse {
  /** Titles found, most popular first. */
  items?: JustWatchItem[];
}

/** Parameters of a JustWatch title search. */
export interface JustWatchSearchOptions {
  /** Page of results to ask for, starting at 1. */
  page: number;
  /** How many results per page. */
  pageSize: number;
  /** Text to search. */
  query: string;
}
