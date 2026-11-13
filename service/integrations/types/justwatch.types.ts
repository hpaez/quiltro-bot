/** Whether a title is a movie or a series. */
export enum TitleKind {
  Movie = 'movie',
  Series = 'series',
}

/** A way of watching a title on one platform, in our own shape. */
export interface JustWatchOffer {
  /** How it is offered: `FLATRATE` (subscription), `RENT`, `BUY`, `FREE`, `ADS` or `CINEMA`. */
  type: string;
  /** Name of the platform (`Netflix`). */
  platform: string;
  /** Page of the title on the platform. */
  url: string;
  /** Price as JustWatch writes it (`2.490 CLP`), when it is paid one by one. */
  price?: string;
  /** The same price as a number, to find the cheapest. */
  priceValue?: number;
}

/** A movie or series found on JustWatch, in our own shape. */
export interface JustWatchItem {
  /** Whether it is a movie or a series. */
  kind: TitleKind;
  /** Title in the requested language. */
  title: string;
  /** Title in its original language. */
  originalTitle?: string;
  /** Path of the title page on JustWatch. */
  fullPath: string;
  /** Absolute URL of the poster, when the title has one. */
  posterUrl?: string;
  /** Absolute URL of a wide picture of the title, when it has one. */
  backdropUrl?: string;
  /** Year the title was released. */
  releaseYear?: number;
  /** Plot, in the requested language. */
  description?: string;
  /** Minutes of the movie, or of each episode of a series. */
  runtimeMinutes?: number;
  /** How many seasons a series has. */
  seasons?: number;
  /** Age rating in the country (`14`, `TE`…). */
  ageCertification?: string;
  /** Codes of the countries where it was made (`US`). */
  countries: string[];
  /** Genres, in the requested language. */
  genres: string[];
  /** JustWatch's own rating, from 0 to 1. */
  jwRating?: number;
  /** Rotten Tomatoes score, from 0 to 100. */
  tomatoMeter?: number;
  /** Whether Rotten Tomatoes marks it as Certified Fresh. */
  certifiedFresh: boolean;
  /** Names of the directors. */
  directors: string[];
  /** Names of the main actors, in JustWatch's order. */
  cast: string[];
  /** Where it can be watched in the country. */
  offers: JustWatchOffer[];
}

/** A platform, as the GraphQL API returns it. */
export interface JustWatchGraphqlPackage {
  /** Name of the platform (`Netflix`). */
  clearName: string;
}

/** A way of watching a title, as the GraphQL API returns it. */
export interface JustWatchGraphqlOffer {
  /** How it is offered: `FLATRATE`, `RENT`, `BUY`, `FREE`, `ADS` or `CINEMA`. */
  monetizationType?: string | null;
  /** Page of the title on the platform. */
  standardWebURL?: string | null;
  /** Price as JustWatch writes it (`2.490 CLP`). */
  retailPrice?: string | null;
  /** The same price as a number. */
  retailPriceValue?: number | null;
  /** The platform offering the title. */
  package: JustWatchGraphqlPackage;
}

/** A wide picture of a title. */
export interface JustWatchGraphqlBackdrop {
  /** Path of the picture on the images server. */
  backdropUrl?: string | null;
}

/** A genre of a title. */
export interface JustWatchGraphqlGenre {
  /** Name of the genre in the requested language. */
  translation?: string | null;
}

/** Scores of a title. */
export interface JustWatchGraphqlScoring {
  /** JustWatch's own rating, from 0 to 1. */
  jwRating?: number | null;
  /** Rotten Tomatoes score, from 0 to 100. */
  tomatoMeter?: number | null;
  /** Whether Rotten Tomatoes marks it as Certified Fresh. */
  certifiedFresh?: boolean | null;
}

/** A person who made a title. */
export interface JustWatchGraphqlCredit {
  /** What they did (`ACTOR`, `DIRECTOR`). */
  role?: string | null;
  /** Name of the person. */
  name?: string | null;
}

/** What JustWatch knows about a title, in the requested language. */
export interface JustWatchGraphqlContent {
  /** Title in the requested language. */
  title: string;
  /** Title in its original language. */
  originalTitle?: string | null;
  /** Path of the title page on JustWatch. */
  fullPath: string;
  /** Year the title was released. */
  originalReleaseYear?: number | null;
  /** Path of the poster on the images server. */
  posterUrl?: string | null;
  /** Wide pictures of the title. */
  backdrops?: JustWatchGraphqlBackdrop[] | null;
  /** Plot. */
  shortDescription?: string | null;
  /** Minutes of the movie, or of each episode of a series. */
  runtime?: number | null;
  /** Age rating in the country. */
  ageCertification?: string | null;
  /** Codes of the countries where it was made. */
  productionCountries?: string[] | null;
  /** Genres of the title. */
  genres?: JustWatchGraphqlGenre[] | null;
  /** Scores of the title. */
  scoring?: JustWatchGraphqlScoring | null;
  /** People who made the title. */
  credits?: JustWatchGraphqlCredit[] | null;
}

/** A title node of the `popularTitles` search. */
export interface JustWatchGraphqlNode {
  /** `Movie` or `Show`. */
  __typename?: string;
  /** Only for series. */
  totalSeasonCount?: number | null;
  /** Title information in the requested language. */
  content: JustWatchGraphqlContent;
  /** Ways of watching the title in the requested country. */
  offers?: JustWatchGraphqlOffer[] | null;
}

/** A result of the `popularTitles` search. */
export interface JustWatchGraphqlEdge {
  /** The title found. */
  node: JustWatchGraphqlNode;
}

/** The titles of the `popularTitles` search. */
export interface JustWatchGraphqlPopularTitles {
  /** The titles found, in JustWatch's order. */
  edges?: JustWatchGraphqlEdge[];
}

/** What the GraphQL search answers. */
export interface JustWatchGraphqlData {
  /** The titles of the search. */
  popularTitles?: JustWatchGraphqlPopularTitles;
}

/** A reason why the GraphQL API rejected a query. */
export interface JustWatchGraphqlError {
  /** What was wrong. */
  message: string;
}

/** Response of the JustWatch GraphQL search. */
export interface JustWatchGraphqlResponse {
  /** Present when the query itself was rejected. */
  errors?: JustWatchGraphqlError[];
  /** The answer of the query. */
  data?: JustWatchGraphqlData;
}

/** Parameters of a JustWatch title search. */
export interface JustWatchSearchOptions {
  /** How many results to ask for. */
  count: number;
  /** Text to search. */
  query: string;
}
