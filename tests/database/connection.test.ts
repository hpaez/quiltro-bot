import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../service/database/connection';
import { createGuildConfigStore } from '../../service/database/guild-config';
import { migrations } from '../../service/database/migrations';

const readVersion = (db: ReturnType<typeof openDatabase>): number =>
  (db.prepare('PRAGMA user_version').get() as { user_version: number })
    .user_version;

describe('openDatabase', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'jarvis-db-test-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('[ERROR] refuses a database that comes from a newer version of the bot', () => {
    const file = join(dir, 'jarvis.db');
    const db = openDatabase(file);
    db.exec(`PRAGMA user_version = ${migrations.length + 1}`);
    db.close();

    expect(() => openDatabase(file)).toThrow(/only knows up to/);
  });

  it('[SUCCESS] creates the file and its folder, and brings the schema up to date', () => {
    const file = join(dir, 'nested', 'folder', 'jarvis.db');
    const db = openDatabase(file);

    expect(existsSync(file)).toBe(true);
    expect(readVersion(db)).toBe(migrations.length);
    db.close();
  });

  it('[SUCCESS] uses WAL and enforces foreign keys', () => {
    const db = openDatabase(join(dir, 'jarvis.db'));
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
    const file = join(dir, 'jarvis.db');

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
