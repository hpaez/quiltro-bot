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
