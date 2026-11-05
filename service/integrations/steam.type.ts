export interface SearchParam {
  name: string;
}

export interface AppId {
  appId: string;
}

export interface GameData {
  gameData: Game;
}

export interface PriceDetail {
  itsFree: boolean;
  initial: number;
  final: number;
  discount: number;
}

export interface GameDetail {
  appId: number;
  name: string;
  description: string;
  metacritic: number;
  itsFree: boolean;
  genres: string;
  developers: string;
  publishers: string;
  initial: number;
  final: number;
  discount: number;
}

export interface Game {
  name: string;
  steam_appid: number;
  required_age: number;
  is_free: boolean;
  short_description: string;
  price_overview: Price;
  developers?: string[];
  publishers?: string[];
  platforms: Platforms;
  metacritic: MetaCritic;
  categories: Category[];
  genres?: Genre[];
  release_date: ReleaseDate;
}

interface Price {
  currency: string;
  initial: number;
  final: number;
  discount_percent: number;
  initial_formatted: string;
  final_formatted: string;
}

interface MetaCritic {
  score: number;
  url: string;
}

interface Platforms {
  windows: boolean;
  mac: boolean;
  linux: boolean;
}

interface Category {
  id: number;
  description: string;
}

interface Genre {
  id: string;
  description: string;
}

interface ReleaseDate {
  coming_soon: boolean;
  date: string;
}
