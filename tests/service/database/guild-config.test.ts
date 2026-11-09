import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import type { GuildConfigStore } from '../../../service/database/types/guild-config.types';
import { createGuildConfigStore } from '../../../service/database/guild-config';

describe('guild config store', () => {
  let db: DatabaseSync;

  let store: GuildConfigStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createGuildConfigStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[ERROR] has nothing for a setting that was never set', () => {
    expect(store.get('guild-1', 'language')).toBeUndefined();
  });

  it('[SUCCESS] saves and reads a setting', () => {
    store.set('guild-1', 'language', 'es');

    expect(store.get('guild-1', 'language')).toBe('es');
  });

  it('[SUCCESS] overwrites a setting', () => {
    store.set('guild-1', 'language', 'es');
    store.set('guild-1', 'language', 'en');

    expect(store.get('guild-1', 'language')).toBe('en');
    expect(store.all('guild-1')).toEqual({ language: 'en' });
  });

  it('[SUCCESS] keeps the servers apart', () => {
    store.set('guild-1', 'language', 'es');
    store.set('guild-2', 'language', 'en');

    expect(store.get('guild-1', 'language')).toBe('es');
    expect(store.get('guild-2', 'language')).toBe('en');
  });

  it('[SUCCESS] lists every setting of a server', () => {
    store.set('guild-1', 'language', 'es');
    store.set('guild-1', 'channel', '123');
    store.set('guild-2', 'language', 'en');

    expect(store.all('guild-1')).toEqual({ language: 'es', channel: '123' });
    expect(store.all('unknown')).toEqual({});
  });

  it('[SUCCESS] removes one setting and says whether it existed', () => {
    store.set('guild-1', 'language', 'es');

    expect(store.remove('guild-1', 'language')).toBe(true);
    expect(store.remove('guild-1', 'language')).toBe(false);
    expect(store.get('guild-1', 'language')).toBeUndefined();
  });

  it('[SUCCESS] removes every setting of a server and counts them', () => {
    store.set('guild-1', 'language', 'es');
    store.set('guild-1', 'channel', '123');
    store.set('guild-2', 'language', 'en');

    expect(store.removeGuild('guild-1')).toBe(2);
    expect(store.all('guild-1')).toEqual({});
    expect(store.get('guild-2', 'language')).toBe('en');
  });
});
