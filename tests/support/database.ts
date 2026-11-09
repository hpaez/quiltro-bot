import type { DatabaseSync } from 'node:sqlite';
import { createCommunityStore } from '../../service/database/community-store';
import { IN_MEMORY, openDatabase } from '../../service/database/connection';
import { createFeedsStore } from '../../service/database/feeds-store';
import { createGuildConfigStore } from '../../service/database/guild-config';
import { createModerationStore } from '../../service/database/moderation-store';
import { createMusicStore } from '../../service/database/music-store';
import { createSessionStore } from '../../service/database/session-store';

/** Every store of the bot, over a database that lives in memory. */
interface Stores {
  db: DatabaseSync;
  guildConfig: ReturnType<typeof createGuildConfigStore>;
  community: ReturnType<typeof createCommunityStore>;
  feeds: ReturnType<typeof createFeedsStore>;
  moderation: ReturnType<typeof createModerationStore>;
  music: ReturnType<typeof createMusicStore>;
  session: ReturnType<typeof createSessionStore>;
}

let current: Stores | undefined;

/**
 * Starts every test with an empty database. Use it in `beforeEach`.
 *
 * @returns The stores, to prepare the data of the test.
 */
export function useMemoryStores(): Stores {
  current?.db.close();
  const db = openDatabase(IN_MEMORY);
  current = {
    db,
    guildConfig: createGuildConfigStore(db),
    community: createCommunityStore(db),
    feeds: createFeedsStore(db),
    moderation: createModerationStore(db),
    music: createMusicStore(db),
    session: createSessionStore(db),
  };

  return current;
}

/** Closes the database of the test. Use it in `afterEach`. */
export function closeMemoryStores(): void {
  current?.db.close();
  current = undefined;
}

const stores = (): Stores => {
  if (!current) throw new Error('useMemoryStores() was not called');
  return current;
};

/**
 * The replacement of `service/database` for the tests that use real stores:
 * `vi.mock('../../service/database', () => import('../support/database').then(m => m.databaseMock()))`.
 *
 * @returns The functions of the module, wired to the database of the test.
 */
export const databaseMock = () => ({
  getGuildConfig: () => stores().guildConfig,
  getCommunityStore: () => stores().community,
  getFeedsStore: () => stores().feeds,
  getModerationStore: () => stores().moderation,
  getMusicStore: () => stores().music,
  getSessionStore: () => stores().session,
});
