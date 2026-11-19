import type { DatabaseSync } from 'node:sqlite';
import { config } from '../helper/config';
import { logger } from '../helper/logger';
import { scheduleBackups } from './backup';
import { openDatabase } from './connection';
import { createAiUsageStore } from './ai-usage-store';
import { createBinCacheStore } from './bin-cache-store';
import type { AiUsageStore } from './types/ai-usage-store.types';
import type { BinCacheStore } from './types/bin-cache-store.types';
import type { FeedsStore } from './types/feeds-store.types';
import type { GuildConfigStore } from './types/guild-config.types';
import type { GuildDataStore } from './types/guild-data.types';
import type { MusicStore } from './types/music-store.types';
import { createFeedsStore } from './feeds-store';
import { createGuildDataStore } from './guild-data';
import { createGuildConfigStore } from './guild-config';
import { createMusicStore } from './music-store';

let database: DatabaseSync | undefined;
let guildConfig: GuildConfigStore | undefined;
let musicStore: MusicStore | undefined;
let feedsStore: FeedsStore | undefined;
let aiUsageStore: AiUsageStore | undefined;
let binCacheStore: BinCacheStore | undefined;
let guildDataStore: GuildDataStore | undefined;
let stopBackups: (() => void) | undefined;

/**
 * Opens the database of the bot (`DATABASE_PATH`) and starts its daily copies.
 * Call it once when the bot starts, before anything uses the stores.
 *
 * @throws When the database cannot be opened.
 */
export function initDatabase(): void {
  if (database) {
    return;
  }

  database = openDatabase(config.DATABASE_PATH, {
    backupDir: config.BACKUP_DIR,
  });
  guildConfig = createGuildConfigStore(database);
  musicStore = createMusicStore(database);
  feedsStore = createFeedsStore(database);
  aiUsageStore = createAiUsageStore(database);
  binCacheStore = createBinCacheStore(database);
  guildDataStore = createGuildDataStore(database);
  stopBackups = scheduleBackups(database, {
    dir: config.BACKUP_DIR,
    keep: config.BACKUP_KEEP,
  });
  logger.info(`Database ready (${config.DATABASE_PATH})`);
}

/**
 * @returns The settings of each server.
 * @throws When {@link initDatabase} has not run.
 */
export function getGuildConfig(): GuildConfigStore {
  if (!guildConfig) {
    throw new Error('The database was not initialized');
  }
  return guildConfig;
}

/**
 * @returns The saved playlists and the history of played songs.
 * @throws When {@link initDatabase} has not run.
 */
export function getMusicStore(): MusicStore {
  if (!musicStore) {
    throw new Error('The database was not initialized');
  }
  return musicStore;
}

/**
 * @returns The subscriptions to the free games.
 * @throws When {@link initDatabase} has not run.
 */
export function getFeedsStore(): FeedsStore {
  if (!feedsStore) {
    throw new Error('The database was not initialized');
  }
  return feedsStore;
}

/**
 * @returns The daily use of the AI command.
 * @throws When {@link initDatabase} has not run.
 */
export function getAiUsageStore(): AiUsageStore {
  if (!aiUsageStore) {
    throw new Error('The database was not initialized');
  }
  return aiUsageStore;
}

/**
 * @returns The BINs already asked to binlist.net.
 * @throws When {@link initDatabase} has not run.
 */
export function getBinCacheStore(): BinCacheStore {
  if (!binCacheStore) {
    throw new Error('The database was not initialized');
  }
  return binCacheStore;
}

/**
 * @returns Everything stored per server, to forget a server the bot left.
 * @throws When {@link initDatabase} has not run.
 */
export function getGuildDataStore(): GuildDataStore {
  if (!guildDataStore) {
    throw new Error('The database was not initialized');
  }
  return guildDataStore;
}

/** Stops the copies and closes the database cleanly (the bot is shutting down). */
export function closeDatabase(): void {
  stopBackups?.();
  stopBackups = undefined;
  database?.close();
  database = undefined;
  guildConfig = undefined;
  musicStore = undefined;
  feedsStore = undefined;
  aiUsageStore = undefined;
  binCacheStore = undefined;
  guildDataStore = undefined;
}
