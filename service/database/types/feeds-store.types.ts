/** What a subscription follows. */
export type FeedKind = 'youtube' | 'twitch' | 'freegames';

/** A subscription: a channel of a server that gets told about something. */
export interface Feed {
  /** The unique identifier of the subscription. */
  id: number;
  /** The server that owns this subscription. */
  guildId: string;
  /** Text channel where the news are posted. */
  channelId: string;
  /** The kind of feed (YouTube, Twitch, or free games). */
  kind: FeedKind;
  /** What is followed: a YouTube channel id, a Twitch login or `epic` for free games. */
  target: string;
  /** Name to show. */
  label: string;
  /** What was last seen (for Twitch: `live` or `offline`). */
  state: string | null;
}

/** What it takes to subscribe. */
export type NewFeed = Pick<
  Feed,
  'guildId' | 'channelId' | 'kind' | 'target' | 'label'
>;

/** Subscriptions and what each already announced. */
export interface FeedsStore {
  /** @returns The id, or `undefined` when the server already follows that. */
  addFeed(feed: NewFeed): number | undefined;
  /** @returns All subscriptions of a server. */
  listFeeds(guildId: string): Feed[];
  /** @returns All subscriptions of a given kind. */
  feedsOfKind(kind: FeedKind): Feed[];
  /** @returns Whether the subscription existed in that server. */
  removeFeed(guildId: string, id: number): boolean;
  /** Sets the state of a subscription (for Twitch: `live` or `offline`). */
  setState(id: number, state: string): void;
  /** Remembers an item as announced. @returns `true` when it was new. */
  markSeen(feedId: number, itemId: string): boolean;
  /** @returns How many items the subscription has already announced. */
  seenCount(feedId: number): number;
}

/** A row of `feeds`, as SQLite returns it. */
export interface FeedDbRow {
  id: number;
  guild_id: string;
  /** Channel where the announcements go. */
  channel_id: string;
  kind: FeedKind;
  /** What is followed: a YouTube channel id, a Twitch login or `epic`. */
  target: string;
  /** Name shown to people (the channel or the streamer). */
  label: string;
  /** Last thing seen, such as `live` or `offline`; `null` before the first check. */
  state: string | null;
}
