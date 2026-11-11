import type { Feed } from '../../database/types/feeds-store.types';
import type {
  EpicGame,
  TwitchStream,
} from '../../integrations/types/feeds.types';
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
