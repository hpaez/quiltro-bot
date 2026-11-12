import type { Feed } from '../../database/types/feeds-store.types';
import type { EpicGame } from '../../integrations/types/epicgames.types';
import type { SteamDeal } from '../../integrations/types/cheapshark.types';
import type { SteamGame } from '../../integrations/types/steam.types';
import type { TwitchStream } from '../../integrations/types/twitch.types';
import type { YoutubeFeedVideo } from '../../integrations/types/youtube.types';

/** Something a subscription has to tell a server. */
export type Announcement =
  | { kind: 'youtube'; feed: Feed; video: YoutubeFeedVideo }
  | { kind: 'twitch'; feed: Feed; stream: TwitchStream }
  | { kind: 'freegame'; feed: Feed; game: EpicGame };

/** A subscription that was just made. */
export interface Subscribed {
  /** The subscription, with its number. */
  feed: Feed;
  /** For free games: what is free right now (it is not announced again). */
  currentGames?: EpicGame[];
}

/** One moment in which bosses appear. */
export interface BossSpawn {
  /** Milliseconds since 1970. */
  at: number;
  /** The bosses that appear together. */
  bosses: string[];
}

/** When the world bosses appear, as the owner of the bot wrote it. */
export interface BossSchedule {
  /** Name of the IANA time zone in which the times are written. */
  timeZone: string;
  /** The moments, each one on some days of the week at a time. */
  spawns: {
    /** Days of the week (0 is Sunday); `undefined` means every day. */
    days: number[] | undefined;
    /** Time of the day, as `HH:mm`. */
    time: string;
    /** The bosses that appear then. */
    bosses: string[];
  }[];
}

/** An alert that is due. */
export interface BossAlert {
  /** Channel where to write it. */
  channelId: string;
  /** Role to ping, if the server chose one. */
  roleId: string | undefined;
  /** The moment that is about to come. */
  spawn: BossSpawn;
}

/** How a server is alerted about the bosses. */
export interface BossSettings {
  /** Channel for the alerts; `undefined` means the server did not turn them on. */
  channelId: string | undefined;
  /** Role to ping, if the server chose one. */
  roleId: string | undefined;
  /** Minutes before the spawn when the alert goes out. */
  minutes: number;
}

/** One deal of Steam with its details, a page of `/deals`. */
export interface DealPage {
  /** The most a game could cost, in US dollars. */
  maxPrice: number;
  /** The page on screen, from 0. */
  index: number;
  /** How many deals were found. */
  total: number;
  /** The deal of the page; `undefined` when nothing is on sale under the price. */
  deal: SteamDeal | undefined;
  /** The game in the Steam store of Chile; `undefined` when Steam did not tell. */
  details: SteamGame | undefined;
}

/** A free game and the window it is free in, enough to tell one giveaway from another. */
export interface FreeGameWindow {
  /** Epic's id of the offer. */
  id: string;
  /** When it starts to be free, in milliseconds since the epoch. */
  startsAt: number;
}

/** How a server wants its alerts of bosses. */
export interface BossAlertOptions {
  /** Channel where to alert. */
  channelId: string;
  /** Role to ping; `null` or missing pings nobody. */
  roleId?: string | null;
  /** How many minutes before the boss to alert; `null` or missing uses the default. */
  minutes?: number | null;
}

/** What somebody wrote to follow a channel of YouTube or Twitch. */
export interface SubscribeRequest {
  /** The server. */
  guildId: string;
  /** Channel where to announce. */
  channelId: string;
  /** What the person wrote: a link, a name or an id. */
  input: string;
}

/** Where a server wants the free games announced. */
export interface FreeGamesRequest {
  /** The server. */
  guildId: string;
  /** Channel where to announce. */
  channelId: string;
}

/** One free game of Epic with whether it is free now or soon, a page of `/freegames now`. */
export interface FreeGamePage {
  /** The game. */
  game: EpicGame;
  /** Whether it is free right now (`false`: it will be soon). */
  isFreeNow: boolean;
}
