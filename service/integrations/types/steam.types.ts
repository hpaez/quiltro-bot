/** A game or software as the Steam `appdetails` endpoint describes it. */
export interface SteamApp {
  /** Name of the game. */
  name: string;
  /** Steam app id. */
  steam_appid: number;
  /** Whether it is free to play. */
  is_free: boolean;
  /** Short description of the store page. */
  short_description?: string;
  /** Banner of the store page (full URL). */
  header_image?: string;
  /** Developer names (missing on some software). */
  developers?: string[];
  /** Publisher names (missing on some software). */
  publishers?: string[];
  /** Store genres (missing on some software). */
  genres?: SteamGenre[];
  /** Price data; missing on free or unreleased games. */
  price_overview?: SteamPriceOverview;
}

/** What `appdetails` answers about one app id. */
export interface SteamAppDetailsEntry {
  /** Whether Steam found the app. */
  success: boolean;
  /** The app, when Steam found it. */
  data?: SteamApp;
}

/** `appdetails` answers with one entry per requested app id. */
export type SteamAppDetailsResponse = Record<
  string,
  SteamAppDetailsEntry | undefined
>;

/** A match of the store search. */
export interface SteamSearchItem {
  /** `app` for games and software, `sub` for store packages. */
  type: string;
  /** Steam app id (or package id when `type` is `sub`). */
  id: number;
}

/** Response of the store search (`/api/storesearch/`), most relevant first. */
export interface SteamStoreSearchResponse {
  /** Matches; missing when the store has none. */
  items?: SteamSearchItem[];
}

/** A genre of the Steam store. */
export interface SteamGenre {
  /** Name of the genre. */
  description: string;
}

/** Price of a game in the Steam store. */
export interface SteamPriceOverview {
  /** Price before the discount, in cents. */
  initial: number;
  /** Price to pay, in cents. */
  final: number;
  /** Discount, in percent. */
  discount_percent: number;
}

/** A Steam game or software, in our own shape. */
export interface SteamGame {
  /** Steam app id. */
  appId: number;
  /** Name of the game. */
  name: string;
  /** Short description; empty when the store page has none. */
  description: string;
  /** Banner of the store page (full URL), when Steam sends one. */
  headerImage?: string;
  /** Whether it is free to play. */
  isFree: boolean;
  /** Genre names (possibly none). */
  genres: string[];
  /** Developer names (possibly none). */
  developers: string[];
  /** Publisher names (possibly none). */
  publishers: string[];
  /** Price before the discount, in cents of the store currency; 0 when Steam sends no price. */
  initial: number;
  /** Price to pay, in cents of the store currency; 0 when Steam sends no price. */
  final: number;
  /** Discount, in percent. */
  discount: number;
}
