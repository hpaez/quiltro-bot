/** Options of {@link openDatabase}. */
export interface OpenOptions {
  /**
   * Folder where a copy is saved before migrating a database that already
   * has data. Without it, no copy is taken.
   */
  backupDir?: string;
}
