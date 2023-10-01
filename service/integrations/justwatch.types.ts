export interface JustWatchSearch {
  items: Item[];
}

export interface Item {
  id: number;
  title: string;
  full_path: string;
  poster: string;
  original_release_year: number;
  offers?: Offer[];
}

export interface Offer {
  provider_id: number;
  retail_price?: number;
}

export type SearchParams = {
  page: number;
  pageSize: number;
  query: string;
};
