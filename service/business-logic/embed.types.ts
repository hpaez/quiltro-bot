/** Ready-to-show data for each embed. Optional fields are skipped by the embed. */

export interface MovieEmbedData {
  title: string;
  description: string;
  poster?: string;
  website: string;
}

export interface SteamGameEmbedData {
  title: string;
  description: string;
  price: string;
  genres: string;
  developers: string;
  publishers: string;
  poster: string;
  website: string;
}

export interface WeatherEmbedData {
  cityName: string;
  phrase: string;
  temperature: string;
  windSpeed: string;
  windGustSpeed: string;
  precipitation: string;
  thunderstorm: string;
  uvIndex: string;
  website: string;
}

export interface BdoPlayerEmbedData {
  familyName: string;
  characterName: string;
  className: string;
  characterLevel: string;
  guildName: string;
  website: string;
}
