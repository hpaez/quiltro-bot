/**
 * Data of the embeds, ready to show. The commands only place these values in
 * the embed; optional fields are skipped when missing.
 */

import type { ServiceHealth } from '../integrations/status/types';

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
  /** The busiest fronts first (the top of the ranking); empty when nothing is being fought. */
  fronts: FrontEmbedData[];
  /** Helldivers in combat in the whole galaxy, formatted. */
  players: string;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One action of the Democracy Space Station. */
export interface StationActionEmbedData {
  /** Name of the action. */
  name: string;
  /** What it does, shortened if it is very long. */
  description: string;
  /** Where the action is in its cycle. */
  state: 'preparing' | 'active' | 'cooldown';
  /** When the current state ends, as a Discord timestamp (the effect, or the cooldown). */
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

/** One indicator of the `/rates` embed, every value already formatted as text. */
export interface RateEmbedData {
  /** Name with its icon (`💵 Dólar observado`). */
  name: string;
  /** Value in pesos (`$927,34`). */
  value: string;
  /** Date of the value (`06/11/2026`). */
  date: string;
}

/** What the `/rates` embed shows about the Chilean indicators. */
export interface RatesEmbedData {
  /** UF, dollar, euro and UTM, in that order. */
  rates: RateEmbedData[];
}

/** What the `/rates` embed shows after converting an amount. */
export interface ConversionEmbedData {
  /** The amount asked for, with its currency (`US$100`). */
  from: string;
  /** The converted amount (`$92.734`). */
  to: string;
  /** What one unit of the source currency is worth in the target (`1 USD = $927,34`). */
  rate: string;
  /** Date(s) of the values used (`06/11/2026`); empty when no indicator was needed. */
  date: string;
}

/** What the `/status` embed shows about one service. */
export interface StatusEmbedData {
  /** Name with its icon (`🤖 Claude`). */
  title: string;
  health: ServiceHealth;
  /** Health in words (`🟢 Operativo`). */
  label: string;
  /** Extra lines: affected parts, open incidents, response time. */
  details: string[];
  /** Page where the state of the service is followed. */
  pageUrl: string;
  /** Where the data comes from, and its limits. */
  source: string;
}

/** What the `/status` embed shows when no service is chosen. */
export interface StatusOverviewEmbedData {
  /** Worst health among the services; it sets the color. */
  health: ServiceHealth;
  /** One line per service (`🤖 **Claude** · 🟢 Operativo`). */
  lines: string[];
}

/** How worrying the state of a domain is; it sets the color of the `/domain` embed. */
export type DomainAlert = 'ok' | 'warning' | 'critical' | 'unknown';

/** One block of the `/domain` embed. */
export interface DomainSectionEmbedData {
  /** Title with its icon (`🧭 DNS`). */
  name: string;
  /** Lines of the block, already formatted. */
  lines: string[];
}

/** A link to another place where the domain can be looked up. */
export interface DomainLinkEmbedData {
  label: string;
  url: string;
}

/** What the `/domain` embed shows about a domain. */
export interface DomainEmbedData {
  /** The domain, as the user would write it. */
  domain: string;
  alert: DomainAlert;
  sections: DomainSectionEmbedData[];
  links: DomainLinkEmbedData[];
}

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
  items: EarthquakeItemEmbedData[];
  /** Where the data comes from. */
  source: string;
}

/** How a shipment is doing; it sets the color of the `/tracking` embed. */
export type ShipmentHealth = 'moving' | 'delivered' | 'exception';

/** What the `/tracking` embed shows about a shipment. */
export interface TrackingEmbedData {
  /** Courier with its icon (`📦 Blue Express`). */
  carrier: string;
  /** The tracking code. */
  code: string;
  /** Current step (`En reparto`). */
  status: string;
  /** What the courier says about the current step. */
  message?: string;
  health: ShipmentHealth;
  /** One line per step of the journey, marking the ones done and the current one. */
  stages: string;
  /** Day the courier promises to deliver (`09/04/2026`); not shown once delivered. */
  promised?: string;
  /** Moment of the last movement, as a Discord timestamp. */
  lastMovement?: string;
  /** Kind of service (`Priority`). */
  service?: string;
  /** Latest movements, one line each; empty when the courier lists none. */
  events: string[];
  /** Page of the courier where the shipment is followed. */
  url: string;
  /** Where the data comes from, and its limits. */
  source: string;
}

/** One pollutant of the `/airquality` embed, every value already formatted as text. */
export interface AirQualityPollutantEmbedData {
  /** Name with the icon of its severity (`🟢 MP 2,5`). */
  title: string;
  /** Lines of the field: value with unit, status, kind of average. */
  value: string;
}

/** What the `/airquality` embed shows about a station. */
export interface AirQualityEmbedData {
  /** Commune of the station. */
  place: string;
  /** How the air is and which station says so; it also says how far it is when it is only nearby. */
  description: string;
  /** Color of the worst status (the one SINCA gives, or the one of the US AQI). */
  color: number;
  pollutants: AirQualityPollutantEmbedData[];
  /** Moment of the latest measurement, as a Discord timestamp. */
  measuredAt: string;
  /** Page of the station on SINCA; missing when the data comes from the backup model. */
  url?: string;
  /** Where the data comes from, and its limits. */
  source: string;
}

/** A field of a market embed. */
export interface MarketEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

/** What the `/stock` and `/crypto` embeds show about an asset. */
export interface MarketEmbedData {
  /** Name of the asset with its ticker. */
  title: string;
  /** Page of the asset (Yahoo Finance, CoinMarketCap). */
  url: string;
  /** Price, change and when it was taken. */
  description: string;
  /** Green when it goes up, red when it goes down. */
  color: number;
  fields: MarketEmbedField[];
  /** Where the data comes from, and its limits. */
  source: string;
}

/** Progress of the Teletón towards its goal. */
export interface TeletonGoalData {
  /** The goal, already formatted (`$44.253.268.546`). */
  text: string;
  /** Percentage of the goal reached, rounded down (can pass 100). */
  percent: number;
  /** Progress bar made of blocks. */
  bar: string;
  /** What is still missing, formatted; missing once the goal is passed. */
  remaining?: string;
}

/** What the `/teleton` embed shows. */
export interface TeletonEmbedData {
  /** Total raised so far, already formatted (`$21.493.010.747`). */
  amount: string;
  /** How close the total is to the goal; missing when the goal is unknown. */
  goal?: TeletonGoalData;
  /** When Teletón updated the figure, as a Discord timestamp (or when it was read, if unknown). */
  updatedAt: string;
  /** The same moment as a relative Discord timestamp (`hace 5 minutos`); missing if the official time is unknown. */
  updatedAgo?: string;
}

/** What the `/solotodo` and `/knasta` embeds show: a short list of offers. */
export interface ShoppingEmbedData {
  /** What was searched. */
  title: string;
  /** Page with the full search on the shopping site. */
  url?: string;
  /** How many results there are and how they were picked. */
  description: string;
  color: number;
  /** One field per offer. */
  fields: MarketEmbedField[];
  /** Where the data comes from, and its limits. */
  source: string;
}

/** What the `/imdb` embed shows about a movie or series. */
export interface ImdbEmbedData {
  /** Title with its year (`Inception (2010)`). */
  title: string;
  /** Page of the title on IMDb. */
  url: string;
  /** Plot in Spanish; missing when it could not be found. */
  description?: string;
  /** Poster, when IMDb has one. */
  poster?: string;
  fields: MarketEmbedField[];
  /** Page of the title on JustWatch, when it was found there. */
  justWatchUrl?: string;
}
