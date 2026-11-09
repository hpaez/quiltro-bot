import type { DatabaseSync } from 'node:sqlite';
import { config } from '../helper/config';
import { logger } from '../helper/logger';
import { scheduleBackups } from './backup';
import { openDatabase } from './connection';
import type { CommunityStore } from './types/community-store.types';
import type { FeedsStore } from './types/feeds-store.types';
import type { GuildConfigStore } from './types/guild-config.types';
import type { ModerationStore } from './types/moderation-store.types';
import type { MusicStore } from './types/music-store.types';
import type { SessionStore } from './types/session-store.types';
import { createCommunityStore } from './community-store';
import { createFeedsStore } from './feeds-store';
import { createGuildConfigStore } from './guild-config';
import { createModerationStore } from './moderation-store';
import { createMusicStore } from './music-store';
import { createSessionStore } from './session-store';

let database: DatabaseSync | undefined;
let guildConfig: GuildConfigStore | undefined;
let musicStore: MusicStore | undefined;
let communityStore: CommunityStore | undefined;
let feedsStore: FeedsStore | undefined;
let moderationStore: ModerationStore | undefined;
let sessionStore: SessionStore | undefined;
let stopBackups: (() => void) | undefined;

/**
 * Opens the database of the bot (`DATABASE_PATH`) and starts its daily copies.
 * Call it once when the bot starts, before anything uses the stores.
 *
 * @throws When the database cannot be opened.
 */
export function initDatabase(): void {
  if (database) return;

  database = openDatabase(config.DATABASE_PATH, {
    backupDir: config.BACKUP_DIR,
  });
  guildConfig = createGuildConfigStore(database);
  musicStore = createMusicStore(database);
  communityStore = createCommunityStore(database);
  feedsStore = createFeedsStore(database);
  moderationStore = createModerationStore(database);
  sessionStore = createSessionStore(database);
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
  if (!guildConfig) throw new Error('The database was not initialized');
  return guildConfig;
}

/**
 * @returns The saved playlists and the history of played songs.
 * @throws When {@link initDatabase} has not run.
 */
export function getMusicStore(): MusicStore {
  if (!musicStore) throw new Error('The database was not initialized');
  return musicStore;
}

/**
 * @returns XP, reminders and events.
 * @throws When {@link initDatabase} has not run.
 */
export function getCommunityStore(): CommunityStore {
  if (!communityStore) throw new Error('The database was not initialized');
  return communityStore;
}

/**
 * @returns The subscriptions to YouTube, Twitch and free games.
 * @throws When {@link initDatabase} has not run.
 */
export function getFeedsStore(): FeedsStore {
  if (!feedsStore) throw new Error('The database was not initialized');
  return feedsStore;
}

/**
 * @returns Moderation cases, tickets and the use of the AI command.
 * @throws When {@link initDatabase} has not run.
 */
export function getModerationStore(): ModerationStore {
  if (!moderationStore) throw new Error('The database was not initialized');
  return moderationStore;
}

/**
 * @returns The logins of the web dashboard.
 * @throws When {@link initDatabase} has not run.
 */
export function getSessionStore(): SessionStore {
  if (!sessionStore) throw new Error('The database was not initialized');
  return sessionStore;
}

/** Stops the copies and closes the database cleanly (the bot is shutting down). */
export function closeDatabase(): void {
  stopBackups?.();
  stopBackups = undefined;
  database?.close();
  database = undefined;
  guildConfig = undefined;
  musicStore = undefined;
  communityStore = undefined;
  feedsStore = undefined;
  moderationStore = undefined;
  sessionStore = undefined;
}
