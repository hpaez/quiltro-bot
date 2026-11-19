import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeDatabase,
  getAiUsageStore,
  getBinCacheStore,
  getFeedsStore,
  getGuildConfig,
  getGuildDataStore,
  getMusicStore,
  initDatabase,
} from '../../../service/database';

const settings = vi.hoisted(() => ({
  DATABASE_PATH: '',
  BACKUP_DIR: '',
  BACKUP_KEEP: 3,
}));

vi.mock('../../../service/helper/config', () => ({ config: settings }));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'jarvis-init-test-'));
  settings.DATABASE_PATH = join(dir, 'data', 'jarvis.db');
  settings.BACKUP_DIR = join(dir, 'data', 'backups');
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

describe('initDatabase', () => {
  it('[SUCCESS] creates the database file where DATABASE_PATH says', () => {
    initDatabase();

    expect(existsSync(settings.DATABASE_PATH)).toBe(true);
  });

  it('[SUCCESS] takes the first daily copy in BACKUP_DIR right away', () => {
    initDatabase();

    expect(readdirSync(settings.BACKUP_DIR)).toEqual([
      expect.stringMatching(/^jarvis-\d{4}-\d{2}-\d{2}\.db$/) as unknown,
    ]);
  });

  it('[SUCCESS] does nothing the second time, so the settings in use stay the same', () => {
    initDatabase();
    const store = getGuildConfig();

    initDatabase();

    expect(getGuildConfig()).toBe(store);
  });
});

describe('getGuildConfig', () => {
  it('[ERROR] fails with a clear message before the database is initialized', () => {
    expect(() => getGuildConfig()).toThrow('not initialized');
  });

  it('[SUCCESS] gives a store that keeps the settings in the database file', () => {
    initDatabase();
    getGuildConfig().set('guild-1', 'language', 'es');
    closeDatabase();

    initDatabase();

    expect(getGuildConfig().get('guild-1', 'language')).toBe('es');
  });
});

describe('closeDatabase', () => {
  it('[ERROR] can be called when nothing is open', () => {
    expect(() => {
      closeDatabase();
    }).not.toThrow();
  });

  it('[SUCCESS] leaves the stores unusable until the next init', () => {
    initDatabase();

    closeDatabase();

    expect(() => getGuildConfig()).toThrow('not initialized');
  });
});

describe('the other stores', () => {
  it('[ERROR] refuse to work before the database is initialized', () => {
    expect(() => getMusicStore()).toThrow('not initialized');
    expect(() => getFeedsStore()).toThrow('not initialized');
    expect(() => getAiUsageStore()).toThrow('not initialized');
    expect(() => getBinCacheStore()).toThrow('not initialized');
    expect(() => getGuildDataStore()).toThrow('not initialized');
  });

  it('[SUCCESS] are available once it is, and gone when it closes', () => {
    initDatabase();

    expect(getMusicStore().listPlaylists('u')).toEqual([]);
    expect(getFeedsStore().listFeeds('g')).toEqual([]);
    expect(getAiUsageStore().aiUsesOf('u', '2026-11-12')).toBe(0);
    expect(getBinCacheStore().getBin('415283')).toBeUndefined();
    expect(getGuildDataStore().storedGuildIds()).toEqual([]);

    closeDatabase();

    expect(() => getMusicStore()).toThrow('not initialized');
  });
});
