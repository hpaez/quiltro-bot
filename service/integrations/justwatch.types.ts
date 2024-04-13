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

export interface SearchParams {
  page: number;
  pageSize: number;
  query: string;
};

export interface MovieData {
  movie: Item;
  providers: Record<number, string>;
}

export interface SearchMovie {
  searchMovie: string,
}
