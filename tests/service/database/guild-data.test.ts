import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import { createFeedsStore } from '../../../service/database/feeds-store';
import { createGuildConfigStore } from '../../../service/database/guild-config';
import { createGuildDataStore } from '../../../service/database/guild-data';
import { createMusicStore } from '../../../service/database/music-store';
import { FeedKind } from '../../../service/database/types/feeds-store.types';
import type { CountDbRow } from '../../../service/database/types/connection.types';
import type { GuildDataStore } from '../../../service/database/types/guild-data.types';

const song = { title: 'Song', author: 'Band', durationMs: 1_000 };

describe('guild data store', () => {
  let db: DatabaseSync;

  let store: GuildDataStore;

  /**
   * Gives a server a setting, a played song and a subscription that already announced something.
   *
   * @param guildId - The server.
   */
  const fill = (guildId: string): void => {
    createGuildConfigStore(db).set(guildId, 'music.dj_role', 'role-1');
    createMusicStore(db).addHistory(guildId, song);
    const feeds = createFeedsStore(db);
    const feedId = feeds.addFeed({
      guildId,
      channelId: 'channel-1',
      kind: FeedKind.FreeGames,
      target: 'epic',
      label: 'Epic Games',
    });
    feeds.markSeen(feedId ?? 0, 'game-1');
  };

  /**
   * @param table - A table of the bot.
   * @returns How many rows it has.
   */
  const count = (table: string): number =>
    (
      db
        .prepare(`SELECT count(*) AS n FROM ${table}`)
        .get() as unknown as CountDbRow
    ).n;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createGuildDataStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[ERROR] deletes nothing for a server it does not know', () => {
    fill('guild-1');

    expect(store.purgeGuild('guild-2')).toEqual({
      settings: 0,
      history: 0,
      feeds: 0,
    });
    expect(store.storedGuildIds()).toEqual(['guild-1']);
  });

  it('[ERROR] rolls everything back when a delete fails', () => {
    fill('guild-1');
    db.exec(
      `CREATE TRIGGER block BEFORE DELETE ON feeds
       BEGIN SELECT RAISE(ABORT, 'blocked'); END`,
    );

    expect(() => store.purgeGuild('guild-1')).toThrow('blocked');
    expect(count('guild_config')).toBe(1);
    expect(count('play_history')).toBe(1);
  });

  it('[SUCCESS] has no servers in an empty database', () => {
    expect(store.storedGuildIds()).toEqual([]);
  });

  it('[SUCCESS] lists each server once, whatever table it is in', () => {
    fill('guild-2');
    createGuildConfigStore(db).set('guild-1', 'music.vote_skip', 'on');
    createMusicStore(db).addHistory('guild-3', song);

    expect(store.storedGuildIds()).toEqual(['guild-1', 'guild-2', 'guild-3']);
  });

  it('[SUCCESS] deletes the settings, the history and the subscriptions of a server', () => {
    fill('guild-1');

    expect(store.purgeGuild('guild-1')).toEqual({
      settings: 1,
      history: 1,
      feeds: 1,
    });
    expect(count('guild_config')).toBe(0);
    expect(count('play_history')).toBe(0);
    expect(count('feeds')).toBe(0);
    expect(count('feed_seen')).toBe(0);
  });

  it('[SUCCESS] keeps the other servers and the playlists of the users', () => {
    fill('guild-1');
    fill('guild-2');
    createMusicStore(db).savePlaylist('user-1', 'mix', [song]);

    store.purgeGuild('guild-1');

    expect(store.storedGuildIds()).toEqual(['guild-2']);
    expect(createMusicStore(db).listPlaylists('user-1')).toHaveLength(1);
  });
});
