/** Only the fields of the JustWatch payload that Jarvis reads. */

export interface JustWatchOffer {
  provider_id: number;
}

export interface JustWatchItem {
  title: string;
  full_path: string;
  /** Path with a `{profile}` placeholder for the image size. */
  poster?: string;
  original_release_year?: number;
  offers?: JustWatchOffer[];
}

export interface JustWatchSearchResponse {
  items?: JustWatchItem[];
}

export interface JustWatchSearchOptions {
  page: number;
  pageSize: number;
  query: string;
}
