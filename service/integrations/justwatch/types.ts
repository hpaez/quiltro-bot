/*
 * JustWatch GraphQL payload (unofficial API). Only the fields Jarvis reads are
 * typed, with the names the API uses. `JustWatchItem` is our own shape.
 */

/** A movie or series found on JustWatch, in our own shape. */
export interface JustWatchItem {
  /** Title in the requested language. */
  title: string;
  /** Path of the title page on JustWatch. */
  fullPath: string;
  /** Absolute URL of the poster, when the title has one. */
  posterUrl?: string;
  /** Year the title was released. */
  releaseYear?: number;
  /** Names of the platforms where the title can be watched, without duplicates. */
  providers: string[];
}

/** A way of watching a title (rent, buy, subscription…) on one platform. */
export interface JustWatchGraphqlOffer {
  /** The platform offering the title. */
  package: {
    /** Name of the platform (`Netflix`). */
    clearName: string;
  };
}

/** A title node of the `popularTitles` search. */
export interface JustWatchGraphqlNode {
  /** Title information in the requested language. */
  content: {
    title: string;
    fullPath: string;
    originalReleaseYear?: number | null;
    posterUrl?: string | null;
  };
  /** Ways of watching the title in the requested country. */
  offers?: JustWatchGraphqlOffer[] | null;
}

/** Response of the JustWatch GraphQL search. */
export interface JustWatchGraphqlResponse {
  /** Present when the query itself was rejected. */
  errors?: { message: string }[];
  data?: {
    popularTitles?: {
      edges?: { node: JustWatchGraphqlNode }[];
    };
  };
}

/** Parameters of a JustWatch title search. */
export interface JustWatchSearchOptions {
  /** How many results to ask for. */
  count: number;
  /** Text to search. */
  query: string;
}
