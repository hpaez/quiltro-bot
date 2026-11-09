import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  backupInto,
  createDailyBackup,
  createPreMigrationBackup,
  dailyBackupName,
  isBackupDue,
  pruneBackups,
  scheduleBackups,
} from '../../../service/database/backup';
import { openDatabase } from '../../../service/database/connection';
import { createGuildConfigStore } from '../../../service/database/guild-config';
import {
  migrations,
  schemaVersion,
} from '../../../service/database/migrations';
import { logger } from '../../../service/helper/logger';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'jarvis-backup-test-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

/** Creates a daily copy file with a modification time. */
const fakeCopy = (name: string, modifiedMs: number): void => {
  const file = join(dir, name);
  writeFileSync(file, 'x');
  utimesSync(file, modifiedMs / 1000, modifiedMs / 1000);
};

/** @returns A database with one saved setting. */
const databaseWithData = (path = ':memory:'): DatabaseSync => {
  const db = openDatabase(path);
  createGuildConfigStore(db).set('guild-1', 'language', 'es');
  return db;
};

describe('dailyBackupName', () => {
  it('[SUCCESS] uses the UTC day', () => {
    expect(dailyBackupName(new Date('2026-11-08T23:59:59Z'))).toBe(
      'jarvis-2026-11-08.db',
    );
    expect(dailyBackupName(new Date('2026-11-09T00:00:00Z'))).toBe(
      'jarvis-2026-11-09.db',
    );
  });
});

describe('backupInto', () => {
  it('[SUCCESS] writes a copy that opens with all the data', () => {
    const db = databaseWithData();
    const target = join(dir, 'nested', 'copy.db');

    backupInto(db, target);

    const copy = openDatabase(target);
    expect(createGuildConfigStore(copy).get('guild-1', 'language')).toBe('es');
    copy.close();
    db.close();
  });

  it('[SUCCESS] copies what a bot is writing right now, without closing it', () => {
    const file = join(dir, 'live.db');
    const db = databaseWithData(file);
    const store = createGuildConfigStore(db);
    store.set('guild-1', 'last', 'before');

    backupInto(db, join(dir, 'copy.db'));
    store.set('guild-1', 'last', 'after');

    const copy = openDatabase(join(dir, 'copy.db'));
    expect(createGuildConfigStore(copy).get('guild-1', 'last')).toBe('before');
    expect(store.get('guild-1', 'last')).toBe('after');
    copy.close();
    db.close();
  });

  it('[SUCCESS] replaces an existing copy and leaves no temporary file behind', () => {
    const db = databaseWithData();
    const target = join(dir, 'copy.db');
    writeFileSync(target, 'old garbage');

    backupInto(db, target);
    backupInto(db, target);

    expect(readdirSync(dir)).toEqual(['copy.db']);
    expect(() => openDatabase(target).close()).not.toThrow();
    db.close();
  });
});

describe('createDailyBackup', () => {
  it('[SUCCESS] names the copy after the day and returns its path', () => {
    const db = databaseWithData();

    const file = createDailyBackup(db, dir, new Date('2026-11-08T10:00:00Z'));

    expect(file).toBe(join(dir, 'jarvis-2026-11-08.db'));
    expect(existsSync(file)).toBe(true);
    db.close();
  });

  it('[SUCCESS] replaces the copy of the same day', () => {
    const db = databaseWithData();
    const day = new Date('2026-11-08T10:00:00Z');

    createDailyBackup(db, dir, day);
    createGuildConfigStore(db).set('guild-2', 'k', 'v');
    const file = createDailyBackup(db, dir, day);

    const copy = openDatabase(file);
    expect(createGuildConfigStore(copy).get('guild-2', 'k')).toBe('v');
    copy.close();
    db.close();
    expect(readdirSync(dir)).toHaveLength(1);
  });
});

describe('createPreMigrationBackup', () => {
  it('[SUCCESS] writes the version change in the name', () => {
    const db = databaseWithData();

    const file = createPreMigrationBackup(db, dir, 1, 2);

    expect(file).toBe(join(dir, 'jarvis-before-v1-to-v2.db'));
    expect(existsSync(file)).toBe(true);
    db.close();
  });
});

describe('pruneBackups', () => {
  it('[ERROR] is fine with a folder that does not exist', () => {
    expect(pruneBackups(join(dir, 'missing'), 3)).toEqual([]);
  });

  it('[SUCCESS] deletes the oldest daily copies and keeps the newest ones', () => {
    for (const day of ['05', '06', '07', '08']) {
      fakeCopy(`jarvis-2026-11-${day}.db`, Date.now());
    }

    const removed = pruneBackups(dir, 2);

    expect(removed.sort()).toEqual([
      'jarvis-2026-11-05.db',
      'jarvis-2026-11-06.db',
    ]);
    expect(readdirSync(dir).sort()).toEqual([
      'jarvis-2026-11-07.db',
      'jarvis-2026-11-08.db',
    ]);
  });

  it('[SUCCESS] judges by the date in the name, not by the modification time', () => {
    fakeCopy('jarvis-2026-11-08.db', Date.now() - 10 * DAY);
    fakeCopy('jarvis-2026-11-01.db', Date.now());

    pruneBackups(dir, 1);

    expect(readdirSync(dir)).toEqual(['jarvis-2026-11-08.db']);
  });

  it('[SUCCESS] never touches pre-migration copies or files that are not copies', () => {
    fakeCopy('jarvis-2026-11-05.db', Date.now());
    fakeCopy('jarvis-2026-11-06.db', Date.now());
    fakeCopy('jarvis-before-v0-to-v1.db', Date.now());
    fakeCopy('notes.txt', Date.now());
    fakeCopy('jarvis-2026-11-04.db.tmp', Date.now());

    pruneBackups(dir, 1);

    expect(readdirSync(dir).sort()).toEqual([
      'jarvis-2026-11-04.db.tmp',
      'jarvis-2026-11-06.db',
      'jarvis-before-v0-to-v1.db',
      'notes.txt',
    ]);
  });

  it('[SUCCESS] deletes nothing when there are fewer copies than the limit', () => {
    fakeCopy('jarvis-2026-11-08.db', Date.now());

    expect(pruneBackups(dir, 7)).toEqual([]);
    expect(readdirSync(dir)).toHaveLength(1);
  });
});

describe('isBackupDue', () => {
  const now = Date.parse('2026-11-08T12:00:00Z');

  it('[SUCCESS] is due when there is no copy or no folder', () => {
    expect(isBackupDue(dir, now)).toBe(true);
    expect(isBackupDue(join(dir, 'missing'), now)).toBe(true);
  });

  it('[SUCCESS] is not due while the newest copy is less than a day old', () => {
    fakeCopy('jarvis-2026-11-08.db', now - 23 * HOUR);

    expect(isBackupDue(dir, now)).toBe(false);
  });

  it('[SUCCESS] is due once the newest copy is a day old', () => {
    fakeCopy('jarvis-2026-11-07.db', now - DAY);

    expect(isBackupDue(dir, now)).toBe(true);
  });

  it('[SUCCESS] looks at the newest copy only', () => {
    fakeCopy('jarvis-2026-11-01.db', now - 7 * DAY);
    fakeCopy('jarvis-2026-11-08.db', now - HOUR);

    expect(isBackupDue(dir, now)).toBe(false);
  });

  it('[SUCCESS] ignores pre-migration copies, which are not the daily ones', () => {
    fakeCopy('jarvis-before-v0-to-v1.db', now - HOUR);

    expect(isBackupDue(dir, now)).toBe(true);
  });
});

describe('scheduleBackups', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-11-08T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('[ERROR] logs a failure and keeps going', () => {
    const db = databaseWithData();
    // A file where the folder should be makes every copy fail.
    const blocked = join(dir, 'blocked');
    writeFileSync(blocked, 'not a folder');

    const stop = scheduleBackups(db, { dir: blocked, keep: 7 });
    vi.advanceTimersByTime(HOUR);

    expect(logger.error).toHaveBeenCalledTimes(2);
    stop();
    db.close();
  });

  it('[SUCCESS] takes a copy as soon as it starts when there is none', () => {
    const db = databaseWithData();

    const stop = scheduleBackups(db, { dir, keep: 7 });

    expect(readdirSync(dir)).toEqual(['jarvis-2026-11-08.db']);
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('backup saved') as unknown,
    );
    stop();
    db.close();
  });

  it('[SUCCESS] does not take another one when the last is recent, even after a restart', () => {
    const db = databaseWithData();
    vi.mocked(logger.info).mockClear();
    fakeCopy('jarvis-2026-11-08.db', Date.now() - HOUR);

    const stop = scheduleBackups(db, { dir, keep: 7 });

    expect(logger.info).not.toHaveBeenCalled();
    stop();
    db.close();
  });

  it('[SUCCESS] checks every hour and takes the next copy when a day has passed', () => {
    const db = databaseWithData();
    const stop = scheduleBackups(db, { dir, keep: 7 });
    // The file system does not follow the fake clock, so the copy is dated by hand.
    const first = join(dir, 'jarvis-2026-11-08.db');
    utimesSync(first, Date.now() / 1000, Date.now() / 1000);

    vi.advanceTimersByTime(23 * HOUR);
    expect(readdirSync(dir)).toEqual(['jarvis-2026-11-08.db']);

    vi.advanceTimersByTime(HOUR);
    expect(readdirSync(dir).sort()).toEqual([
      'jarvis-2026-11-08.db',
      'jarvis-2026-11-09.db',
    ]);
    stop();
    db.close();
  });

  it('[SUCCESS] deletes the copies over the limit', () => {
    const db = databaseWithData();
    const stop = scheduleBackups(db, { dir, keep: 2 });

    vi.advanceTimersByTime(3 * DAY);

    expect(readdirSync(dir)).toHaveLength(2);
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('old ones deleted') as unknown,
    );
    stop();
    db.close();
  });

  it('[SUCCESS] stops when asked', () => {
    const db = databaseWithData();
    const stop = scheduleBackups(db, { dir, keep: 7 });
    stop();

    vi.advanceTimersByTime(3 * DAY);

    expect(readdirSync(dir)).toEqual(['jarvis-2026-11-08.db']);
    db.close();
  });
});

describe('openDatabase with a backup folder', () => {
  const backups = (): string[] =>
    existsSync(join(dir, 'backups')) ? readdirSync(join(dir, 'backups')) : [];

  it('[SUCCESS] takes no copy of a brand-new database: there is nothing to protect', () => {
    openDatabase(join(dir, 'jarvis.db'), {
      backupDir: join(dir, 'backups'),
    }).close();

    expect(backups()).toEqual([]);
  });

  it('[SUCCESS] copies a database with data before migrating it', () => {
    const file = join(dir, 'jarvis.db');
    // An old database: one table, schema at version 0.
    const old = new DatabaseSync(file);
    old.exec('CREATE TABLE legacy (id INTEGER)');
    old.exec('INSERT INTO legacy VALUES (42)');
    old.close();

    openDatabase(file, { backupDir: join(dir, 'backups') }).close();

    expect(backups()).toEqual([`jarvis-before-v0-to-v${migrations.length}.db`]);
    const copy = new DatabaseSync(join(dir, 'backups', backups()[0] ?? ''));
    expect(copy.prepare('SELECT id FROM legacy').get()).toEqual({ id: 42 });
    expect(schemaVersion(copy)).toBe(0);
    copy.close();
  });

  it('[SUCCESS] takes no copy when the database is already up to date', () => {
    const file = join(dir, 'jarvis.db');
    databaseWithData(file).close();
    mkdirSync(join(dir, 'backups'));

    openDatabase(file, { backupDir: join(dir, 'backups') }).close();

    expect(backups()).toEqual([]);
  });
});
