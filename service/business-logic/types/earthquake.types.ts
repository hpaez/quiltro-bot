/** Data of the earthquake embeds, ready to show. */

/** One earthquake of the `/earthquake` embed, every value already formatted as text. */
export interface EarthquakeItemEmbedData {
  /** Magnitude with its color icon (`🟠 M 5.3 Ml`). */
  title: string;
  /** Lines of the block: where, region, depth, when, link. */
  lines: string[];
}

/** What the `/earthquake` embed shows. */
export interface EarthquakesEmbedData {
  /** What the list is (`Últimos 5 sismos de M 4.5 o más · USGS`). */
  title: string;
  /** Biggest magnitude of the list; it sets the color. */
  maxMagnitude: number;
  /** The earthquakes, the newest first. */
  items: EarthquakeItemEmbedData[];
  /** Where the data comes from. */
  source: string;
}

/** What a reference says once it is in Spanish. */
export interface Reference {
  /** `50 km al noroeste de Ovalle`. */
  text: string;
  /** What came after the first comma (usually the country), if anything. */
  tail?: string;
}
