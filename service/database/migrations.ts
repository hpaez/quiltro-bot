import type { DatabaseSync } from 'node:sqlite';

/**
 * Changes to the schema, in order. The position in the list is the schema
 * version (`PRAGMA user_version`). Never edit one that already ran in
 * production: add a new one at the end.
 */
export const migrations: readonly string[] = [
  // 1: settings of each server, as key/value pairs.
  `CREATE TABLE guild_config (
    guild_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (guild_id, key)
  ) WITHOUT ROWID`,
];

/**
 * @param db - The open database.
 * @returns The schema version it is at (`0` for a new database).
 */
export function schemaVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get() as
    { user_version: number } | undefined;
  return row?.user_version ?? 0;
}

/**
 * Brings the schema up to date, running only the migrations that are missing.
 * Each one runs in its own transaction, together with the version bump.
 *
 * @param db - The open database.
 * @returns How many migrations were applied.
 * @throws When the database comes from a newer version of the bot.
 */
export function migrate(db: DatabaseSync): number {
  const current = schemaVersion(db);

  if (current > migrations.length) {
    throw new Error(
      `The database is at version ${current} but this bot only knows up to ${migrations.length}`,
    );
  }

  let applied = 0;

  for (const [index, sql] of migrations.entries()) {
    if (index < current) continue;

    db.exec('BEGIN');
    try {
      db.exec(sql);
      // The version is a number we control, so it is safe to put in the statement.
      db.exec(`PRAGMA user_version = ${index + 1}`);
      db.exec('COMMIT');
      applied += 1;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return applied;
}
