import { getFeedsStore } from '../database';
import type { Feed } from '../database/types/feeds-store.types';
import { NotFoundError, UserError } from '../helper/errors';
import { logger } from '../helper/logger';
import { getEpicFreeGames } from '../integrations/epicgames';
import type {
  Announcement,
  FreeGameWindow,
  Subscribed,
} from './types/feeds.types';
import type { FreeGamesRequest } from './types/feeds.types';
import { FeedKind } from '../database/types/feeds-store.types';
import { t } from '../i18n/i18n';

export const MAX_FEEDS = 25;
const SEEDED = 'seeded';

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
    throw new UserError(t({ id: 'feeds.tooMany', params: { max: MAX_FEEDS } }));
  }

  const id = store.addFeed(feed);
  if (id === undefined) {
    throw new UserError(
      t({ id: 'feeds.alreadyFollowing', params: { label: feed.label } }),
    );
  }

  return { ...feed, id };
}

/**
 * Follows the free games of Epic: each new one is announced.
 *
 * @param request - The server and the channel where to announce.
 * @returns The subscription and the games that are free right now.
 * @throws {UserError} When the server already follows them or has too many.
 * @throws {UpstreamError} When Epic fails.
 */
export async function subscribeFreeGames(
  request: FreeGamesRequest,
): Promise<Subscribed> {
  const { now } = await getEpicFreeGames();
  const feed = subscribe({
    guildId: request.guildId,
    channelId: request.channelId,
    kind: FeedKind.FreeGames,
    target: 'epic',
    label: t({ id: 'feeds.epicLabel' }),
  });

  const store = getFeedsStore();
  for (const game of now) {
    store.markSeen(feed.id, gameKey(game));
  }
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
    throw new NotFoundError(t({ id: 'feeds.notFollowing', params: { id } }));
  }
}

/**
 * Names a free game together with its window, so a game that comes back is announced again.
 *
 * @param game - A game that Epic gives away.
 * @returns The key under which its announcement is remembered.
 */
const gameKey = (game: FreeGameWindow): string => `${game.id}:${game.startsAt}`;

/**
 * Looks for games that Epic started to give away.
 *
 * @returns What to announce.
 */
export async function pollFreeGames(): Promise<Announcement[]> {
  const store = getFeedsStore();
  const feeds = store.feedsOfKind(FeedKind.FreeGames);
  if (feeds.length === 0) {
    return [];
  }

  let now;
  try {
    now = (await getEpicFreeGames()).now;
  } catch (error) {
    logger.warn('Could not read the free games of Epic', error);
    return [];
  }

  const announcements: Announcement[] = [];
  for (const feed of feeds) {
    if (feed.state === undefined) {
      for (const game of now) {
        store.markSeen(feed.id, gameKey(game));
      }
      store.setState(feed.id, SEEDED);
      continue;
    }

    announcements.push(
      ...now
        .filter(game => store.markSeen(feed.id, gameKey(game)))
        .map(game => ({ feed, game })),
    );
  }

  return announcements;
}
