import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCommunityStore } from '../../../service/database/community-store';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import type { CommunityStore } from '../../../service/database/types/community-store.types';

describe('community store', () => {
  let db: DatabaseSync;
  let store: CommunityStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createCommunityStore(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('levels', () => {
    it('[ERROR] has no level for a member that never spoke, and no place in the ranking', () => {
      expect(store.getLevel('guild-1', 'user-1')).toBeUndefined();
      expect(store.rankOf('guild-1', 'user-1')).toBe(0);
    });

    it('[SUCCESS] adds XP and counts the messages', () => {
      store.addXp('guild-1', 'user-1', 10, 1000);
      const level = store.addXp('guild-1', 'user-1', 5, 2000);

      expect(level).toEqual({
        userId: 'user-1',
        xp: 15,
        messages: 2,
        lastXpAt: 2000,
      });
    });

    it('[SUCCESS] ranks the members by XP', () => {
      store.addXp('guild-1', 'low', 5, 1);
      store.addXp('guild-1', 'high', 50, 1);
      store.addXp('guild-2', 'other', 500, 1);

      expect(store.topLevels('guild-1', 10).map(row => row.userId)).toEqual([
        'high',
        'low',
      ]);
      expect(store.rankOf('guild-1', 'high')).toBe(1);
      expect(store.rankOf('guild-1', 'low')).toBe(2);
    });

    it('[SUCCESS] resets the XP of a server only', () => {
      store.addXp('guild-1', 'user-1', 5, 1);
      store.addXp('guild-2', 'user-1', 5, 1);

      expect(store.resetLevels('guild-1')).toBe(1);
      expect(store.getLevel('guild-2', 'user-1')).toBeDefined();
    });
  });
});
