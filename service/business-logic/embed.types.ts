/**
 * Data of the embeds, ready to show. The commands only place these values in
 * the embed; optional fields are skipped when missing.
 */

/** What the `/justwatch` embed shows about a movie or series. */
export interface MovieEmbedData {
  /** Embed title (`¿Dónde ver …?`). */
  title: string;
  /** Platforms where the title can be watched, or a note saying there are none. */
  description: string;
  /** Poster image URL, when JustWatch has one. */
  poster?: string;
  /** Link to the title on JustWatch. */
  website: string;
}

/** What the `/steam` embed shows about a game or software. */
export interface SteamGameEmbedData {
  /** Name of the game. */
  title: string;
  /** Short description of the store page. */
  description: string;
  /** Price label, with the discount when there is one. */
  price: string;
  /** Genres separated by commas (`N/D` when unknown). */
  genres: string;
  /** Developers separated by commas (`N/D` when unknown). */
  developers: string;
  /** Publishers separated by commas (`N/D` when unknown). */
  publishers: string;
  /** Capsule image URL. */
  poster: string;
  /** Link to the store page. */
  website: string;
}

/** What the `/weather` embed shows, every value already formatted as text. */
export interface WeatherEmbedData {
  /** City and country (`Santiago, Chile`). */
  cityName: string;
  /** Short description of the day (`Soleado`). */
  phrase: string;
  /** Maximum and minimum temperature. */
  temperature: string;
  /** Wind direction and speed. */
  windSpeed: string;
  /** Wind gust direction and speed. */
  windGustSpeed: string;
  /** Probability of precipitation. */
  precipitation: string;
  /** Probability of thunderstorms. */
  thunderstorm: string;
  /** UV index with its category (`N/D` when unknown). */
  uvIndex: string;
  /** Link to the forecast on AccuWeather. */
  website: string;
}

/** What the Black Desert Online search embeds show about a player. */
export interface BdoPlayerEmbedData {
  /** Family name (the account name). */
  familyName: string;
  /** Name of the main character. */
  characterName: string;
  /** Class of the main character. */
  className: string;
  /** Level of the main character, as the site writes it. */
  characterLevel: string;
  /** Guild name (`Sin guild` when the player has none). */
  guildName: string;
  /** Link to the player's profile. */
  website: string;
}

/** What the `/valorant` embed shows about a player. */
export interface ValorantPlayerEmbedData {
  /** Riot ID (`Name#Tag`). */
  title: string;
  /** Account level. */
  level: string;
  /** Region of the account (`NA`, `LATAM`...). */
  region: string;
  /** Current rank with its RR, or a note saying the player is unranked. */
  rank: string;
  /** RR gained or lost in the last game (`N/D` when unranked). */
  lastChange: string;
  /** Best rank ever reached with its season (`N/D` when unknown). */
  peak: string;
  /** Player card image URL. */
  card: string;
  /** Link to the profile on tracker.gg. */
  website: string;
}
