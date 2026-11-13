import type { Feed } from '../../database/types/feeds-store.types';
import type { EpicGame } from '../../integrations/types/epicgames.types';
import type { SteamDeal } from '../../integrations/types/cheapshark.types';
import type { SteamGame } from '../../integrations/types/steam.types';

/** A free game that a subscription has to tell a server about. */
export interface Announcement {
  /** The subscription, with the channel where to announce. */
  feed: Feed;
  /** The game that Epic started to give away. */
  game: EpicGame;
}

/** A subscription that was just made. */
export interface Subscribed {
  /** The subscription, with its number. */
  feed: Feed;
  /** For free games: what is free right now (it is not announced again). */
  currentGames?: EpicGame[];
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
  deal?: SteamDeal;
  /** The game in the Steam store of Chile; `undefined` when Steam did not tell. */
  details?: SteamGame;
}

/** A free game and the window it is free in, enough to tell one giveaway from another. */
export interface FreeGameWindow {
  /** Epic's id of the offer. */
  id: string;
  /** When it starts to be free, in milliseconds since the epoch. */
  startsAt: number;
}

/** Where a server wants the free games announced. */
export interface FreeGamesRequest {
  /** The server. */
  guildId: string;
  /** Channel where to announce. */
  channelId: string;
}

/** One free game of Epic with whether it is free now or soon, a page of `/freegames`. */
export interface FreeGamePage {
  /** The game. */
  game: EpicGame;
  /** Whether it is free right now (`false`: it will be soon). */
  isFreeNow: boolean;
}
