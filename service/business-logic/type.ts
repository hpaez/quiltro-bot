export type EmbedMovie = {
  title: string;
  description: string;
  poster: string;
  website: string;
};

export type EmbedSteamGame = {
  title: string;
  description: string;
  price: string;
  genres: string;
  developers: string;
  publishers: string;
  poster: string;
  website: string;
};

export type EmbedWeather = {
  cityName: string;
  phrase: string;
  temperature: string;
  windSpeed: string;
  windGustSpeed: string;
  precipitation: string;
  thunderstorm: string;
  uvIndex: string;
  website: string;
};

export type EmbedPlayerBDO = {
  description: string;
  familyName: string;
  characterName: string;
  className: string;
  characterLevel: string;
  guildName: string;
  poster?: string;
  website: string;
};
