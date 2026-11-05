/** Only the fields of the Steam `appdetails` payload that Jarvis reads. */
export interface SteamApp {
  name: string;
  steam_appid: number;
  is_free: boolean;
  short_description?: string;
  developers?: string[];
  publishers?: string[];
  genres?: { description: string }[];
  price_overview?: {
    initial: number;
    final: number;
    discount_percent: number;
  };
}

/** `appdetails` answers with one entry per requested app id. */
export type SteamAppDetailsResponse = Record<
  string,
  { success: boolean; data?: SteamApp } | undefined
>;

export interface SteamGame {
  appId: number;
  name: string;
  /** Empty when the store page has no description. */
  description: string;
  isFree: boolean;
  genres: string[];
  developers: string[];
  publishers: string[];
  /** Prices in cents of the store currency; 0 when Steam sends no price. */
  initial: number;
  final: number;
  discount: number;
}
