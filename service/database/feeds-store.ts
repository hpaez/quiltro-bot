import type { DatabaseSync } from 'node:sqlite';
import type { Feed, FeedsStore } from './types/feeds-store.types';
import type { FeedDbRow } from './types/feeds-store.types';
import type { CountDbRow } from './types/connection.types';

/**
 * @param row - A row of `feeds`.
 * @returns The subscription, with the names the bot uses.
 */
const toFeed = (row: FeedDbRow): Feed => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  kind: row.kind,
  target: row.target,
  label: row.label,
  state: row.state ?? undefined,
});

/**
 * Builds the access to the subscriptions.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createFeedsStore(db: DatabaseSync): FeedsStore {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO feeds (guild_id, channel_id, kind, target, label)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const selectGuild = db.prepare(
    'SELECT * FROM feeds WHERE guild_id = ? ORDER BY id',
  );
  const selectKind = db.prepare(
    'SELECT * FROM feeds WHERE kind = ? ORDER BY id',
  );
  const deleteOne = db.prepare(
    'DELETE FROM feeds WHERE guild_id = ? AND id = ?',
  );
  const updateState = db.prepare('UPDATE feeds SET state = ? WHERE id = ?');
  const insertSeen = db.prepare(
    'INSERT OR IGNORE INTO feed_seen (feed_id, item_id) VALUES (?, ?)',
  );
  const countSeen = db.prepare(
    'SELECT count(*) AS n FROM feed_seen WHERE feed_id = ?',
  );

  return {
    addFeed: feed => {
      const result = insert.run(
        feed.guildId,
        feed.channelId,
        feed.kind,
        feed.target,
        feed.label,
      );
      return Number(result.changes) > 0
        ? Number(result.lastInsertRowid)
        : undefined;
    },

    listFeeds: guildId =>
      (selectGuild.all(guildId) as unknown as FeedDbRow[]).map(toFeed),

    feedsOfKind: kind =>
      (selectKind.all(kind) as unknown as FeedDbRow[]).map(toFeed),

    removeFeed: (guildId, id) => Number(deleteOne.run(guildId, id).changes) > 0,

    setState: (id, state) => {
      updateState.run(state, id);
    },

    markSeen: (feedId, itemId) =>
      Number(insertSeen.run(feedId, itemId).changes) > 0,

    seenCount: feedId => (countSeen.get(feedId) as unknown as CountDbRow).n,
  };
}
