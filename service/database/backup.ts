import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import { dirname, join } from 'node:path';
import { logger } from '../helper/logger';

/** `jarvis-2026-11-08.db`: one copy a day. */
const DAILY_NAME = /^jarvis-\d{4}-\d{2}-\d{2}\.db$/;
const MS_PER_HOUR = 60 * 60 * 1000;
/** A new daily copy is taken once the newest one is older than this. */
const DAILY_INTERVAL_MS = 24 * MS_PER_HOUR;
/** How often it is checked whether a copy is due (a restart does not take an extra one). */
const CHECK_INTERVAL_MS = MS_PER_HOUR;

/**
 * Copies the database into a new file. It is a consistent snapshot even while
 * the bot is writing, and it does not pause the bot. The file only gets its
 * final name when it is complete, so a half-written file never looks like a copy.
 *
 * @param db - The open database.
 * @param target - Where to write the copy; an existing file is replaced.
 */
export function backupInto(db: DatabaseSync, target: string): void {
  mkdirSync(dirname(target), { recursive: true });

  const temporary = `${target}.tmp`;
  rmSync(temporary, { force: true });
  db.prepare('VACUUM INTO ?').run(temporary);
  renameSync(temporary, target);
}

/**
 * @param now - The moment of the copy.
 * @returns The name of the daily copy, in UTC (`jarvis-2026-11-08.db`).
 */
export const dailyBackupName = (now: Date): string =>
  `jarvis-${now.toISOString().slice(0, 10)}.db`;

/**
 * Takes the copy of the day. A second one on the same day replaces the first.
 *
 * @param db - The open database.
 * @param dir - Folder of the copies.
 * @param now - The moment of the copy.
 * @returns The path of the copy.
 */
export function createDailyBackup(
  db: DatabaseSync,
  dir: string,
  now = new Date(),
): string {
  const target = join(dir, dailyBackupName(now));
  backupInto(db, target);
  return target;
}

/**
 * Takes a copy before the schema changes, so a bad migration can be undone.
 *
 * @param db - The open database, still at the old version.
 * @param dir - Folder of the copies.
 * @param from - Version the database is at.
 * @param to - Version it is about to reach.
 * @returns The path of the copy.
 */
export function createPreMigrationBackup(
  db: DatabaseSync,
  dir: string,
  from: number,
  to: number,
): string {
  const target = join(dir, `jarvis-before-v${from}-to-v${to}.db`);
  backupInto(db, target);
  return target;
}

/**
 * Lists the daily copies, newest first. Other files of the folder are never touched.
 *
 * @param dir - Folder of the copies.
 * @returns The file names (the date in them makes alphabetical order chronological).
 */
function listDailyBackups(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter(name => DAILY_NAME.test(name))
      .sort()
      .reverse();
  } catch {
    // No folder yet means no copies.
    return [];
  }
}

/**
 * Deletes the oldest daily copies, keeping the newest ones.
 *
 * @param dir - Folder of the copies.
 * @param keep - How many to keep.
 * @returns The names of the deleted files.
 */
export function pruneBackups(dir: string, keep: number): string[] {
  const old = listDailyBackups(dir).slice(keep);
  for (const name of old) rmSync(join(dir, name), { force: true });
  return old;
}

/**
 * Tells whether it is time for a new daily copy.
 *
 * @param dir - Folder of the copies.
 * @param now - The current time, in milliseconds (a parameter so it can be tested).
 * @returns `true` when there is no copy yet or the newest is a day old.
 */
export function isBackupDue(dir: string, now = Date.now()): boolean {
  const newest = listDailyBackups(dir)[0];
  if (!newest) return true;

  return now - statSync(join(dir, newest)).mtimeMs >= DAILY_INTERVAL_MS;
}

/** Where the copies go and how many are kept. */
export interface BackupSchedule {
  dir: string;
  keep: number;
}

/**
 * Takes a daily copy for as long as the bot runs: one when it starts (if the
 * last one is a day old) and then it checks every hour. A failure is logged and
 * never stops the bot.
 *
 * @param db - The open database.
 * @param schedule - Folder and number of copies to keep.
 * @returns A function that stops the schedule.
 */
export function scheduleBackups(
  db: DatabaseSync,
  { dir, keep }: BackupSchedule,
): () => void {
  const run = (): void => {
    try {
      if (!isBackupDue(dir)) return;

      const file = createDailyBackup(db, dir);
      const removed = pruneBackups(dir, keep);
      logger.info(
        `Database backup saved (${file})${removed.length > 0 ? `, ${removed.length} old ones deleted` : ''}`,
      );
    } catch (error) {
      logger.error('Database backup failed', error);
    }
  };

  run();
  // `unref` so the timer alone never keeps the process alive.
  const timer = setInterval(run, CHECK_INTERVAL_MS).unref();

  return () => {
    clearInterval(timer);
  };
}
