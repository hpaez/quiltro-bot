/** A game that Epic gives away for a while. */
export interface EpicGame {
  /** Epic's id of the offer. */
  id: string;
  /** Name of the game. */
  title: string;
  /** Who publishes it, when Epic says. */
  seller: string | undefined;
  /** Page of the game in the store. */
  url: string | undefined;
  /** A wide picture of the game. */
  imageUrl: string | undefined;
  /** When it starts to be free, in milliseconds since the epoch. */
  startsAt: number;
  /** When it stops being free, in milliseconds since the epoch. */
  endsAt: number;
  /** What it costs when it is not free, written as the store writes it. */
  normalPrice: string | undefined;
}

/** What Epic gives away now and soon. */
export interface EpicFreeGames {
  /** Free right now, the ones that end first first. */
  now: EpicGame[];
  /** Free soon, the ones that start first first. */
  upcoming: EpicGame[];
}

/** A game on sale in Steam. */
export interface SteamDeal {
  /** Name of the game. */
  title: string;
  /** Price with the discount, in US dollars. */
  salePrice: number;
  /** Price without the discount, in US dollars. */
  normalPrice: number;
  /** Discount, from 0 to 100. */
  savings: number;
  /** Page of the game in Steam (or the link of CheapShark when the id is not known). */
  url: string;
  /** A small picture of the game. */
  thumbnailUrl: string | undefined;
  /** Score of the critics, when there is one. */
  metacriticScore: number | undefined;
  /** What the Steam reviews say (`Very Positive`). */
  ratingText: string | undefined;
}

/** A video of a YouTube channel. */
export interface YoutubeFeedVideo {
  /** Id of the video. */
  id: string;
  /** Title of the video. */
  title: string;
  /** Link to watch it. */
  url: string;
  /** When it was published, in milliseconds since the epoch. */
  publishedAt: number;
}

/** The latest videos of a YouTube channel. */
export interface YoutubeFeed {
  /** Id of the channel (`UC` and 22 characters). */
  channelId: string;
  /** Name of the channel. */
  channelTitle: string;
  /** The newest first. */
  videos: YoutubeFeedVideo[];
}

/** Somebody who is streaming on Twitch right now. */
export interface TwitchStream {
  /** Login in lowercase. */
  login: string;
  /** Name as the streamer writes it. */
  displayName: string;
  /** Title of the stream. */
  title: string;
  /** What they are playing, when Twitch says. */
  game: string | undefined;
  /** How many people are watching. */
  viewers: number;
  /** A picture of the stream. */
  thumbnailUrl: string | undefined;
  /** When it started, in milliseconds since the epoch. */
  startedAt: number;
}

/** An account of Twitch. */
export interface TwitchUser {
  /** Login in lowercase. */
  login: string;
  /** Name as the streamer writes it. */
  displayName: string;
}
