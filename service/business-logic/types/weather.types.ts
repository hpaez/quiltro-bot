import type { MessageKey } from '../../i18n/types/i18n.types';
/** Data of the weather embeds, ready to show. */

/** What the `/weather` embed shows, every value already formatted as text. */
export interface WeatherEmbedData {
  /** City and country (`Santiago, Chile`). */
  cityName: string;
  /** Short description of the day, written to follow "está" (`nublado`). */
  phrase: string;
  /** Emoji that matches the weather. */
  emoji: string;
  /** Embed color that matches the weather. */
  color: number;
  /** Gif that illustrates the weather, when it could be fetched. */
  image?: string;
  /** Maximum and minimum temperature, with icons. */
  temperature: string;
  /** Wind arrow and speed (`➡️ 12 km/h`). */
  windSpeed: string;
  /** Gust arrow, origin and speed. */
  windGustSpeed: string;
  /** Probability of precipitation. */
  precipitation: string;
  /** Whether thunderstorms are expected (`Sí` / `No`). */
  thunderstorm: string;
  /** UV index with its risk icon and category (`N/D` when unknown). */
  uvIndex: string;
  /** Link to the weather provider. */
  website: string;
  /** Link where the city's weather can be seen in more detail (AccuWeather search). */
  weatherUrl: string;
}

/** How a kind of weather looks in the embed. */
export interface WeatherStyle {
  /** Emoji of the weather. */
  emoji: string;
  /** What to search on Giphy for a picture of this weather. */
  gifTag: string;
  /** Embed color. */
  color: number;
}

/** How a weather code of Open-Meteo is described. */
export interface WeatherCondition {
  /** Key of how the day is, finishing the sentence of the embed (`despejado`, `con lluvia`). */
  phrase: MessageKey;
  /** Emoji, gif and color that go with it. */
  style: WeatherStyle;
}
