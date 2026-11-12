/** Options of {@link openDatabase}. */
export interface OpenOptions {
  /**
   * Folder where a copy is saved before migrating a database that already
   * has data. Without it, no copy is taken.
   */
  backupDir?: string;
}

/** The answer of a `SELECT count(*) AS n`, as SQLite returns it. */
export interface CountDbRow {
  /** How many rows there are. */
  n: number;
}

/** The answer of `PRAGMA user_version`, as SQLite returns it. */
export interface VersionDbRow {
  /** Version of the schema the database is at. */
  user_version: number;
}
