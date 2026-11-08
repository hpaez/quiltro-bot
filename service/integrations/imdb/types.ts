/** A title found by the IMDb search box. */
export interface ImdbTitle {
  /** IMDb id (`tt1375666`). */
  id: string;
  name: string;
  year?: number;
  /** Main actors, as IMDb lists them. */
  cast?: string;
  /** Poster address. */
  poster?: string;
}

/** What IMDb knows about a title besides its name. */
export interface ImdbDetails {
  /** Kind of title in English as IMDb names it (`movie`, `tvSeries`). */
  kind?: string;
  /** Average vote, from 1 to 10. */
  rating?: number;
  votes?: number;
  runtimeSeconds?: number;
  /** Last year of a series that already ended. */
  endYear?: number;
  genres: string[];
  /** Plot in English. */
  plot?: string;
}
