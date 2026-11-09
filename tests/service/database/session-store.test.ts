import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import { createSessionStore } from '../../../service/database/session-store';
import type {
  SessionStore,
  WebSession,
} from '../../../service/database/types/session-store.types';

const session = (expiresAt: number): WebSession => ({
  userId: 'user-1',
  username: 'hugo',
  globalName: null,
  avatar: null,
  expiresAt,
});

describe('session store', () => {
  let db: DatabaseSync;
  let store: SessionStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createSessionStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[ERROR] finds nothing for a cookie that was never saved', () => {
    expect(store.find('missing')).toBeUndefined();
  });

  it('[ERROR] cannot end a login twice', () => {
    store.add('hash', session(1000));
    store.remove('hash');

    expect(store.remove('hash')).toBe(false);
    expect(store.remove('missing')).toBe(false);
  });

  it('[SUCCESS] keeps the login under the hash of its cookie', () => {
    store.add('hash', {
      ...session(1000),
      globalName: 'Hugo',
      avatar: 'abc',
    });

    expect(store.find('hash')).toEqual({
      userId: 'user-1',
      username: 'hugo',
      globalName: 'Hugo',
      avatar: 'abc',
      expiresAt: 1000,
    });
  });

  it('[SUCCESS] ends a login', () => {
    store.add('hash', session(1000));

    expect(store.remove('hash')).toBe(true);
    expect(store.find('hash')).toBeUndefined();
  });

  it('[SUCCESS] deletes only the logins that expired', () => {
    store.add('old', session(100));
    store.add('fresh', session(5000));

    expect(store.purgeExpired(1000)).toBe(1);
    expect(store.find('old')).toBeUndefined();
    expect(store.find('fresh')).toBeDefined();
  });
});
