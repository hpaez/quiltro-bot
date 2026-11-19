import type { DatabaseSync } from 'node:sqlite';
import { createAiUsageStore } from '../../service/database/ai-usage-store';
import { createBinCacheStore } from '../../service/database/bin-cache-store';
import { IN_MEMORY, openDatabase } from '../../service/database/connection';
import { createFeedsStore } from '../../service/database/feeds-store';
import { createGuildConfigStore } from '../../service/database/guild-config';
import { createGuildDataStore } from '../../service/database/guild-data';
import { createMusicStore } from '../../service/database/music-store';

/** Every store of the bot, over a database that lives in memory. */
interface Stores {
  db: DatabaseSync;
  guildConfig: ReturnType<typeof createGuildConfigStore>;
  feeds: ReturnType<typeof createFeedsStore>;
  aiUsage: ReturnType<typeof createAiUsageStore>;
  binCache: ReturnType<typeof createBinCacheStore>;
  guildData: ReturnType<typeof createGuildDataStore>;
  music: ReturnType<typeof createMusicStore>;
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
    feeds: createFeedsStore(db),
    aiUsage: createAiUsageStore(db),
    binCache: createBinCacheStore(db),
    guildData: createGuildDataStore(db),
    music: createMusicStore(db),
  };

  return current;
}

/** Closes the database of the test. Use it in `afterEach`. */
export function closeMemoryStores(): void {
  current?.db.close();
  current = undefined;
}

const stores = (): Stores => {
  if (!current) {
    throw new Error('useMemoryStores() was not called');
  }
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
  getFeedsStore: () => stores().feeds,
  getAiUsageStore: () => stores().aiUsage,
  getBinCacheStore: () => stores().binCache,
  getGuildDataStore: () => stores().guildData,
  getMusicStore: () => stores().music,
});
