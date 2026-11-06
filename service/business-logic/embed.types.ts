/**
 * Data of the embeds, ready to show. The commands only place these values in
 * the embed; optional fields are skipped when missing.
 */

/** What the `/ping` reply shows. */
export interface PingEmbedData {
  /** The joke, with the latency. */
  text: string;
  /** Gif URL that goes with the joke, when there is one. */
  gif?: string;
}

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
  /** Banner image URL, when Steam has one. */
  poster?: string;
  /** Link to the store page. */
  website: string;
}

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

/** What the Black Desert Online search embeds show about a player. */
export interface BdoPlayerEmbedData {
  /** Family name (the account name). */
  familyName: string;
  /** Name of the main character. */
  characterName: string;
  /** Class of the main character. */
  className: string;
  /** Level of the main character (`61`, or `🔒 Privado`). */
  characterLevel: string;
  /** Guild name (`Sin guild` when the player has none, `🔒 Privado` when hidden). */
  guildName: string;
  /** Link to the guild page; only when the player has a visible guild. */
  guildUrl?: string;
  /** URL of the class icon (SVG) on the official site, when available. */
  classIcon?: string;
  /** Whether the character shown is the one marked as the main character. */
  isMainCharacter: boolean;
  /** Date the family (clan) was created (`21/11/2019`); `🔒 Privado` when hidden. */
  createdAt: string;
  /** Gear Score line: `half (full ATQ+DEF)`; `🔒 Privado` when hidden. */
  gearScore: string;
  /** Class portrait shown next to the class name (as thumbnail), when available. */
  classImage?: string;
  /** Whether the player hides their level or guild. */
  isPrivate: boolean;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
  /** Link to the player's profile. */
  website: string;
}

/** What the Black Desert Online guild search embed shows about a guild. */
export interface BdoGuildEmbedData {
  /** Guild name. */
  name: string;
  /** Guild master (`🔒 Privado` when the site hides it). */
  leaderName: string;
  /** Link to the guild master's profile, when the site gives one. */
  leaderUrl?: string;
  /** Date the guild was created (`30/07/2023`). */
  createdAt: string;
  /** Number of members (`98`, or `🔒 Privado` when hidden). */
  memberCount: string;
  /** Territory the guild occupies, or `Sin territorio` / `Sin datos`. */
  occupation: string;
  /** Whether the guild occupies a territory right now. */
  hasTerritory: boolean;
  /** Whether the guild hides its leader or its member count. */
  isPrivate: boolean;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
  /** Link to the guild page. */
  website: string;
}

/** What the `/valorant` embed shows about a player. */
export interface ValorantPlayerEmbedData {
  /** Riot ID (`Name#Tag`). */
  title: string;
  /** Account level. */
  level: string;
  /** Region of the account with its emoji (`🌎 Latinoamérica`). */
  region: string;
  /** Current rank with its RR, or a note saying the player is unranked. */
  rank: string;
  /** Tier number of the current rank (3 is Iron 1, 27 is Radiant); 0 when unranked. */
  rankTier: number;
  /** Icon of the current rank (the unranked badge when there is none). */
  rankIcon: string;
  /** Color of the current rank, for the side bar of the embed. */
  color: number;
  /** Best rank ever reached with its season (`N/D` when unknown). */
  peak: string;
  /** Position on the regional leaderboard (`#123`), when the player is on it. */
  leaderboard?: string;
  /** One shield emoji per rank shield (`🛡️🛡️`), only when there is at least one. */
  shields?: string;
  /** Wins and losses over every season (`56% win rate (230 V · 182 D)`), when there is any game. */
  record?: string;
  /** Player card image URL. */
  card: string;
  /** Screenshot of a Valorant map as a light JPEG, the big image of the embed, when it could be prepared. */
  image?: Buffer;
  /** Link to the profile on tracker.gg. */
  website: string;
}

/** One Major Order of the `/helldivers` embed, every value already formatted as text. */
export interface MajorOrderEmbedData {
  /** Name of the order (`ORDEN SUPREMA`). */
  title: string;
  /** Story text of the order; empty when there is none. */
  briefing: string;
  /** One line per objective, with its progress. */
  objectives: string;
  /** Reward (`45 medallas`), when the order gives one. */
  reward?: string;
  /** When the order ends, as a Discord timestamp that counts down. */
  expires: string;
  /** Whether every objective is done. */
  isComplete: boolean;
}

/** What the `/helldivers` embed shows about the galactic war. */
export interface HelldiversEmbedData {
  /** Active Major Orders; empty between orders. */
  orders: MajorOrderEmbedData[];
  /** Helldivers playing right now, formatted. */
  players: string;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One front of the `/helldivers campaigns` embed, every value already formatted as text. */
export interface FrontEmbedData {
  /** Name of the planet. */
  name: string;
  /** Name of the sector. */
  sector: string;
  /** Enemy with its icon (`🐛 Terminidos`). */
  enemy: string;
  /** Progress bar and percent for a liberation, or the deadline for a defense. */
  progress: string;
  /** Helldivers fighting there, formatted. */
  players: string;
}

/** What the `/helldivers campaigns` embed shows about the fronts. */
export interface HelldiversFrontsEmbedData {
  /** The busiest fronts first; empty when nothing is being fought. */
  fronts: FrontEmbedData[];
  /** How many fronts were left out to fit the embed. */
  hidden: number;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One message of the `/helldivers dispatches` embed. */
export interface DispatchEmbedData {
  /** Text of the message, shortened if it is very long. */
  message: string;
  /** When it was published, as a Discord timestamp that counts up. */
  published: string;
}

/** What the `/helldivers dispatches` embed shows. */
export interface HelldiversDispatchesEmbedData {
  /** Latest messages, newest first; empty when there are none. */
  dispatches: DispatchEmbedData[];
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One action of the Democracy Space Station. */
export interface StationActionEmbedData {
  /** Name of the action. */
  name: string;
  /** What it does, shortened if it is very long. */
  description: string;
  /** When its effect ends, as a Discord timestamp; absent when it is not active. */
  endsAt?: string;
}

/** What the `/helldivers station` embed shows about the Democracy Space Station. */
export interface HelldiversStationEmbedData {
  /** Planet the station is over (`Merak (Sector)`), when known. */
  planet?: string;
  /** When the vote for the next planet ends, as a Discord timestamp. */
  electionEnds?: string;
  /** Actions of the station; empty when the API reports none. */
  actions: StationActionEmbedData[];
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}
