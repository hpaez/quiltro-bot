import type { DatabaseSync } from 'node:sqlite';
import { config } from '../helper/config';
import { logger } from '../helper/logger';
import { scheduleBackups } from './backup';
import { openDatabase } from './connection';
import type { GuildConfigStore } from './types/guild-config.types';
import { createGuildConfigStore } from './guild-config';

let database: DatabaseSync | undefined;
let guildConfig: GuildConfigStore | undefined;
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

/** Stops the copies and closes the database cleanly (the bot is shutting down). */
export function closeDatabase(): void {
  stopBackups?.();
  stopBackups = undefined;
  database?.close();
  database = undefined;
  guildConfig = undefined;
}
