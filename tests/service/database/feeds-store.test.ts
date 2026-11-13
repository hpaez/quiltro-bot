import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import { createFeedsStore } from '../../../service/database/feeds-store';
import type { FeedsStore } from '../../../service/database/types/feeds-store.types';
import { FeedKind } from '../../../service/database/types/feeds-store.types';

const feed = {
  guildId: 'guild-1',
  channelId: 'chan-1',
  kind: FeedKind.Twitch,
  target: 'ibai',
  label: 'Ibai',
};

describe('feeds store', () => {
  let db: DatabaseSync;
  let store: FeedsStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createFeedsStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[ERROR] does not follow the same thing twice in a server', () => {
    store.addFeed(feed);

    expect(store.addFeed({ ...feed, channelId: 'chan-2' })).toBeUndefined();
    expect(store.listFeeds('guild-1')).toHaveLength(1);
  });

  it('[ERROR] cannot remove a subscription of another server', () => {
    const id = store.addFeed(feed)!;

    expect(store.removeFeed('guild-2', id)).toBe(false);
  });

  it('[SUCCESS] subscribes and lists by server and by kind', () => {
    store.addFeed(feed);
    store.addFeed({
      ...feed,
      kind: FeedKind.Youtube,
      target: 'UC1',
      label: 'Canal',
    });
    store.addFeed({ ...feed, guildId: 'guild-2' });

    expect(store.listFeeds('guild-1').map(row => row.kind)).toEqual([
      'twitch',
      'youtube',
    ]);
    expect(store.feedsOfKind(FeedKind.Twitch)).toHaveLength(2);
  });

  it('[SUCCESS] remembers the state of a subscription', () => {
    const id = store.addFeed(feed)!;
    expect(store.listFeeds('guild-1')[0]?.state).toBeUndefined();

    store.setState(id, 'live');

    expect(store.listFeeds('guild-1')[0]?.state).toBe('live');
  });

  it('[SUCCESS] tells an item apart the first time only', () => {
    const id = store.addFeed(feed)!;

    expect(store.markSeen(id, 'video-1')).toBe(true);
    expect(store.markSeen(id, 'video-1')).toBe(false);
    expect(store.seenCount(id)).toBe(1);
  });

  it('[SUCCESS] removes a subscription with what it had seen', () => {
    const id = store.addFeed(feed)!;
    store.markSeen(id, 'video-1');

    expect(store.removeFeed('guild-1', id)).toBe(true);
    expect(db.prepare('SELECT count(*) AS n FROM feed_seen').get()).toEqual({
      n: 0,
    });
  });
});
