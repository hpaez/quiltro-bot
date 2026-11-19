import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../../../service/database/connection';
import { createGuildConfigStore } from '../../../service/database/guild-config';
import { migrations } from '../../../service/database/migrations';

const readVersion = (db: ReturnType<typeof openDatabase>): number =>
  (db.prepare('PRAGMA user_version').get() as { user_version: number })
    .user_version;

describe('openDatabase', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'quiltro-bot-db-test-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('[ERROR] refuses a database that comes from a newer version of the bot', () => {
    const file = join(dir, 'quiltro.db');
    const db = openDatabase(file);
    db.exec(`PRAGMA user_version = ${migrations.length + 1}`);
    db.close();

    expect(() => openDatabase(file)).toThrow(/only knows up to/);
  });

  it('[ERROR] closes the file when it refuses the database, so it can be deleted', () => {
    const file = join(dir, 'quiltro.db');
    const db = openDatabase(file);
    db.exec(`PRAGMA user_version = ${migrations.length + 1}`);
    db.close();
    const close = vi.spyOn(DatabaseSync.prototype, 'close');

    expect(() => openDatabase(file)).toThrow(/only knows up to/);

    expect(close).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] creates the file and its folder, and brings the schema up to date', () => {
    const file = join(dir, 'nested', 'folder', 'quiltro.db');
    const db = openDatabase(file);

    expect(existsSync(file)).toBe(true);
    expect(readVersion(db)).toBe(migrations.length);
    db.close();
  });

  it('[SUCCESS] drops the logins of the web dashboard, which moved to quiltro-api', () => {
    const file = join(dir, 'quiltro.db');
    const old = new DatabaseSync(file);
    for (const sql of migrations.slice(0, 6)) {
      old.exec(sql);
    }
    old.exec('PRAGMA user_version = 6');
    old.close();

    const db = openDatabase(file);
    const table = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'web_sessions'",
      )
      .get();

    expect(table).toBeUndefined();
    expect(readVersion(db)).toBe(migrations.length);
    db.close();
  });

  it('[SUCCESS] drops the tables of the removed commands and the settings nobody reads', () => {
    const file = join(dir, 'quiltro.db');
    const old = new DatabaseSync(file);
    for (const sql of migrations.slice(0, 8)) {
      old.exec(sql);
    }
    old.exec('PRAGMA user_version = 8');
    const config = createGuildConfigStore(old);
    config.set('guild-1', 'welcome.channel', 'chan-1');
    config.set('guild-1', 'music.dj_role', 'role-1');
    old.close();

    const db = openDatabase(file);
    const tables = (
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('levels', 'reminders', 'events', 'event_rsvps', 'mod_cases', 'tickets')",
        )
        .all() as { name: string }[]
    ).map(row => row.name);

    expect(tables).toEqual([]);
    expect(createGuildConfigStore(db).all('guild-1')).toEqual({
      'music.dj_role': 'role-1',
    });
    expect(readVersion(db)).toBe(migrations.length);
    db.close();
  });

  it('[SUCCESS] uses WAL and enforces foreign keys', () => {
    const db = openDatabase(join(dir, 'quiltro.db'));
    const journal = db.prepare('PRAGMA journal_mode').get() as {
      journal_mode: string;
    };
    const foreignKeys = db.prepare('PRAGMA foreign_keys').get() as {
      foreign_keys: number;
    };

    expect(journal.journal_mode).toBe('wal');
    expect(foreignKeys.foreign_keys).toBe(1);
    db.close();
  });

  it('[SUCCESS] keeps the data when it is opened again, without migrating twice', () => {
    const file = join(dir, 'quiltro.db');

    const first = openDatabase(file);
    createGuildConfigStore(first).set('guild-1', 'language', 'es');
    first.close();

    const second = openDatabase(file);
    expect(createGuildConfigStore(second).get('guild-1', 'language')).toBe(
      'es',
    );
    expect(readVersion(second)).toBe(migrations.length);
    second.close();
  });
});
