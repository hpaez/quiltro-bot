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

/** The app token Twitch gave the bot, kept until it is about to expire. */
export interface TwitchToken {
  /** The token itself. */
  value: string;
  /** When it stops working, in milliseconds since the epoch. */
  expiresAt: number;
}
