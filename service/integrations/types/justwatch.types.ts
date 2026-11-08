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

/** A title node of the details search (scores, length, genres and plot). */
export interface JustWatchGraphqlDetailsNode {
  /** `Movie` or `Show`. */
  __typename: string;
  content: {
    shortDescription?: string | null;
    runtime?: number | null;
    genres?: { translation?: string | null }[] | null;
    externalIds?: { imdbId?: string | null } | null;
    scoring?: {
      imdbScore?: number | null;
      imdbVotes?: number | null;
    } | null;
    fullPath: string;
  };
}

/** Response of the JustWatch GraphQL search. */
export interface JustWatchGraphqlResponse<Node = JustWatchGraphqlNode> {
  /** Present when the query itself was rejected. */
  errors?: { message: string }[];
  data?: {
    popularTitles?: {
      edges?: { node: Node }[];
    };
  };
}

/** What JustWatch knows about a title, besides where to watch it. */
export interface JustWatchDetails {
  /** IMDb id of the title (`tt0141842`), to tell titles with the same name apart. */
  imdbId?: string;
  /** Whether it is a movie or a series. */
  kind: 'movie' | 'series';
  /** Path of the title page on JustWatch. */
  fullPath: string;
  /** Plot, in the requested language. */
  description?: string;
  /** Minutes of the movie, or of each episode of a series. */
  runtimeMinutes?: number;
  /** Genres, in the requested language. */
  genres: string[];
  /** IMDb average vote, from 1 to 10. */
  imdbScore?: number;
  imdbVotes?: number;
}

/** Parameters of a JustWatch title search. */
export interface JustWatchSearchOptions {
  /** How many results to ask for. */
  count: number;
  /** Text to search. */
  query: string;
}
