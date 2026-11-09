import { getFeedsStore } from '../database';
import type { Feed } from '../database/types/feeds-store.types';
import { NotFoundError, UserError } from '../helper/errors';
import { logger } from '../helper/logger';
import { getEpicFreeGames } from '../integrations/epic';
import {
  getTwitchStreams,
  getTwitchUser,
  isTwitchConfigured,
  TWITCH_BATCH,
} from '../integrations/twitch';
import {
  getYoutubeFeed,
  resolveYoutubeChannel,
} from '../integrations/youtube-feed';
import type { TwitchStream } from '../integrations/types/feeds.types';
import type { Announcement, Subscribed } from './types/feeds.types';

/** Subscriptions a server can have. */
export const MAX_FEEDS = 25;
/** News of one subscription told in a single round. */
const MAX_PER_ROUND = 3;
/** A video older than this is not news. */
const FRESH_MS = 7 * 24 * 60 * 60_000;
/** State of a subscription whose current items were noted without announcing them. */
const SEEDED = 'seeded';
/** State of a Twitch subscription whose streamer is streaming. */
const LIVE = 'live';
/** State of a Twitch subscription whose streamer is not streaming. */
const OFFLINE = 'offline';
/** Takes the login out of a Twitch name or link. */
const TWITCH_LOGIN = /(?:twitch\.tv\/)?@?([a-z0-9_]{4,25})\/?$/i;

/**
 * Saves a subscription, checking the limits of the server.
 *
 * @param feed - What to follow and where to announce it.
 * @returns The subscription, with its number.
 * @throws {UserError} When the server follows too many things or already follows this one.
 */
function subscribe(feed: Omit<Feed, 'id' | 'state'>): Feed {
  const store = getFeedsStore();
  if (store.listFeeds(feed.guildId).length >= MAX_FEEDS) {
    throw new UserError(
      `📭 Este servidor ya sigue ${MAX_FEEDS} cosas. Quita alguna con /notify remove.`,
    );
  }

  const id = store.addFeed(feed);
  if (id === undefined) {
    throw new UserError(`📌 Este servidor ya sigue **${feed.label}**.`);
  }

  return { ...feed, id, state: null };
}

/**
 * Follows a YouTube channel: its new videos are announced in a channel.
 *
 * @param request - The server, the channel where to announce and what the person wrote (link, @name or id).
 * @returns The subscription.
 * @throws {UserError} When the channel is not found, is already followed or the server has too many.
 * @throws {UpstreamError} When YouTube fails.
 */
export async function subscribeYoutube(request: {
  guildId: string;
  channelId: string;
  input: string;
}): Promise<Subscribed> {
  const youtubeId = await resolveYoutubeChannel(request.input);
  const youtube = await getYoutubeFeed(youtubeId);
  const feed = subscribe({
    guildId: request.guildId,
    channelId: request.channelId,
    kind: 'youtube',
    target: youtubeId,
    label: youtube.channelTitle,
  });

  // What is already published is not news.
  const store = getFeedsStore();
  for (const video of youtube.videos) store.markSeen(feed.id, video.id);
  store.setState(feed.id, SEEDED);

  return { feed };
}

/**
 * Follows a Twitch streamer: their streams are announced when they start.
 *
 * @param request - The server, the channel where to announce and what the person wrote (login or link).
 * @returns The subscription.
 * @throws {UserError} When Twitch is not set up, the account does not exist, is already followed or the server has too many.
 * @throws {UpstreamError} When Twitch fails.
 */
export async function subscribeTwitch(request: {
  guildId: string;
  channelId: string;
  input: string;
}): Promise<Subscribed> {
  if (!isTwitchConfigured()) {
    throw new UserError(
      '🟣 Las alertas de Twitch no están activadas: el dueño del bot debe poner TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET (gratis en dev.twitch.tv).',
    );
  }

  const login = TWITCH_LOGIN.exec(request.input.trim())?.[1]?.toLowerCase();
  if (!login) {
    throw new NotFoundError(
      '🔍 Escribe el nombre de usuario de Twitch o su link.',
    );
  }

  const user = await getTwitchUser(login);
  if (!user) throw new NotFoundError(`🔍 No encontré a ${login} en Twitch.`);

  const feed = subscribe({
    guildId: request.guildId,
    channelId: request.channelId,
    kind: 'twitch',
    target: user.login,
    label: user.displayName,
  });
  const live = await getTwitchStreams([user.login]);
  getFeedsStore().setState(feed.id, live.has(user.login) ? LIVE : OFFLINE);

  return { feed };
}

/**
 * Follows the free games of Epic: each new one is announced.
 *
 * @param request - The server and the channel where to announce.
 * @returns The subscription and the games that are free right now.
 * @throws {UserError} When the server already follows them or has too many.
 * @throws {UpstreamError} When Epic fails.
 */
export async function subscribeFreeGames(request: {
  guildId: string;
  channelId: string;
}): Promise<Subscribed> {
  const { now } = await getEpicFreeGames();
  const feed = subscribe({
    guildId: request.guildId,
    channelId: request.channelId,
    kind: 'freegames',
    target: 'epic',
    label: 'Juegos gratis de Epic',
  });

  const store = getFeedsStore();
  for (const game of now) store.markSeen(feed.id, gameKey(game));
  store.setState(feed.id, SEEDED);

  return { feed, currentGames: now };
}

/**
 * @param guildId - The server.
 * @returns What the server follows.
 */
export const listFollowed = (guildId: string): Feed[] =>
  getFeedsStore().listFeeds(guildId);

/**
 * Stops following something.
 *
 * @param guildId - The server.
 * @param id - Number of the subscription.
 * @throws {NotFoundError} When the server does not have it.
 */
export function unfollow(guildId: string, id: number): void {
  if (!getFeedsStore().removeFeed(guildId, id)) {
    throw new NotFoundError(
      `🔍 Este servidor no sigue nada con el número ${id}.`,
    );
  }
}

/**
 * Names a free game together with its window, so a game that comes back is announced again.
 *
 * @param game - A game that Epic gives away.
 * @returns The key under which its announcement is remembered.
 */
const gameKey = (game: { id: string; startsAt: number }): string =>
  `${game.id}:${game.startsAt}`;

/**
 * Looks for new videos in the channels that servers follow.
 *
 * @param now - The current moment, in milliseconds.
 * @returns What to announce, the oldest first.
 */
export async function pollYoutube(now: number): Promise<Announcement[]> {
  const store = getFeedsStore();
  const feeds = store.feedsOfKind('youtube');
  const announcements: Announcement[] = [];

  const targets = [...new Set(feeds.map(feed => feed.target))];
  const results = await Promise.all(
    targets.map(async target => {
      try {
        return { target, videos: (await getYoutubeFeed(target)).videos };
      } catch (error) {
        logger.warn(`Could not read the YouTube feed of ${target}`, error);
        return undefined;
      }
    }),
  );

  for (const result of results) {
    if (!result) continue;

    for (const feed of feeds.filter(
      candidate => candidate.target === result.target,
    )) {
      if (feed.state === null) {
        for (const video of result.videos) store.markSeen(feed.id, video.id);
        store.setState(feed.id, SEEDED);
        continue;
      }

      const fresh = result.videos
        .filter(video => now - video.publishedAt <= FRESH_MS)
        .filter(video => store.markSeen(feed.id, video.id))
        .sort((a, b) => a.publishedAt - b.publishedAt)
        .slice(-MAX_PER_ROUND);
      announcements.push(
        ...fresh.map(video => ({ kind: 'youtube' as const, feed, video })),
      );
    }
  }

  return announcements;
}

/**
 * Looks for streamers that started streaming.
 *
 * @returns What to announce. It is empty when Twitch is not set up.
 */
export async function pollTwitch(): Promise<Announcement[]> {
  if (!isTwitchConfigured()) return [];

  const store = getFeedsStore();
  const feeds = store.feedsOfKind('twitch');
  const logins = [...new Set(feeds.map(feed => feed.target))];
  const live = new Map<string, TwitchStream>();

  const batches: string[][] = [];
  for (let start = 0; start < logins.length; start += TWITCH_BATCH) {
    batches.push(logins.slice(start, start + TWITCH_BATCH));
  }
  try {
    for (const found of await Promise.all(batches.map(getTwitchStreams))) {
      for (const [login, stream] of found) live.set(login, stream);
    }
  } catch (error) {
    logger.warn('Could not ask Twitch who is live', error);
    // Without an answer nobody is marked as offline, so nobody is announced twice.
    return [];
  }

  const announcements: Announcement[] = [];
  for (const feed of feeds) {
    const stream = live.get(feed.target);
    if (stream) {
      if (feed.state === OFFLINE) {
        announcements.push({ kind: 'twitch', feed, stream });
      }
      if (feed.state !== LIVE) store.setState(feed.id, LIVE);
    } else if (feed.state !== OFFLINE) {
      store.setState(feed.id, OFFLINE);
    }
  }

  return announcements;
}

/**
 * Looks for games that Epic started to give away.
 *
 * @returns What to announce.
 */
export async function pollFreeGames(): Promise<Announcement[]> {
  const store = getFeedsStore();
  const feeds = store.feedsOfKind('freegames');
  if (feeds.length === 0) return [];

  let now;
  try {
    now = (await getEpicFreeGames()).now;
  } catch (error) {
    logger.warn('Could not read the free games of Epic', error);
    return [];
  }

  const announcements: Announcement[] = [];
  for (const feed of feeds) {
    if (feed.state === null) {
      for (const game of now) store.markSeen(feed.id, gameKey(game));
      store.setState(feed.id, SEEDED);
      continue;
    }

    announcements.push(
      ...now
        .filter(game => store.markSeen(feed.id, gameKey(game)))
        .map(game => ({ kind: 'freegame' as const, feed, game })),
    );
  }

  return announcements;
}
