import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { logger } from '../helper/logger';
import { createPreMigrationBackup } from './backup';
import { migrate, migrations, schemaVersion } from './migrations';
import type { OpenOptions } from './types/connection.types';

/** Path that keeps the database only in memory (tests). */
export const IN_MEMORY = ':memory:';

/**
 * Tells whether the database already has tables, that is, data worth protecting.
 *
 * @param db - The open database.
 * @returns `false` for a new, empty database.
 */
const hasTables = (db: DatabaseSync): boolean =>
  (
    db
      .prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'")
      .get() as { n: number }
  ).n > 0;

/**
 * Opens the SQLite database, creating the file and its folder if they do not
 * exist, and brings the schema up to date.
 *
 * @param path - Path of the database file, or {@link IN_MEMORY}.
 * @param options - See {@link OpenOptions}.
 * @returns The open database.
 * @throws When the file cannot be opened or a migration fails (the file is closed again).
 */
export function openDatabase(
  path: string,
  { backupDir }: OpenOptions = {},
): DatabaseSync {
  if (path !== IN_MEMORY) mkdirSync(dirname(path), { recursive: true });

  const db = new DatabaseSync(path);

  // A database that cannot be used (too new, failed migration) must not stay open:
  // it would keep the file locked, which on Windows blocks deleting or moving it.
  try {
    // WAL: readers do not block the writer, and a crash cannot corrupt the file.
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('PRAGMA busy_timeout = 5000');

    const from = schemaVersion(db);
    if (backupDir && from < migrations.length && hasTables(db)) {
      const file = createPreMigrationBackup(
        db,
        backupDir,
        from,
        migrations.length,
      );
      logger.info(`Database copied to ${file} before migrating it`);
    }

    const applied = migrate(db);
    if (applied > 0)
      logger.info(`Database migrated (${applied} changes applied)`);

    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
