import { describe, expect, it } from 'vitest';
import {
  SESSION_TTL_MS,
  createSessionService,
} from '../../../api/business-logic/sessions';
import type {
  SessionStore,
  WebSession,
} from '../../../service/database/types/session-store.types';

/** A store in memory that remembers what was saved under each hash. */
const memoryStore = () => {
  const saved = new Map<string, WebSession>();
  const store: SessionStore = {
    add: (hash, session) => void saved.set(hash, session),
    find: hash => saved.get(hash),
    remove: hash => saved.delete(hash),
    purgeExpired: now => {
      let count = 0;
      for (const [hash, session] of saved) {
        if (session.expiresAt < now) {
          saved.delete(hash);
          count++;
        }
      }
      return count;
    },
  };
  return { saved, store };
};

const identity = {
  id: 'user-1',
  username: 'hugo',
  globalName: 'Hugo',
  avatar: undefined,
};

describe('session service', () => {
  it('[ERROR] does not know a cookie that was never given', () => {
    const { store } = memoryStore();

    expect(createSessionService(store).resolve('made-up')).toBeUndefined();
  });

  it('[ERROR] forgets a login once it expired', () => {
    const { store, saved } = memoryStore();
    const sessions = createSessionService(store);
    const { token } = sessions.start(identity, 1000);

    expect(sessions.resolve(token, 1000 + SESSION_TTL_MS)).toBeUndefined();
    expect(saved.size).toBe(0);
  });

  it('[ERROR] does not know a cookie after the person logged out', () => {
    const { store } = memoryStore();
    const sessions = createSessionService(store);
    const { token } = sessions.start(identity);

    sessions.end(token);

    expect(sessions.resolve(token)).toBeUndefined();
  });

  it('[SUCCESS] gives a cookie that finds the person for a week', () => {
    const { store } = memoryStore();
    const sessions = createSessionService(store);

    const { token, expiresAt } = sessions.start(identity, 1000);

    expect(expiresAt).toBe(1000 + SESSION_TTL_MS);
    expect(sessions.resolve(token, 2000)).toMatchObject({
      userId: 'user-1',
      username: 'hugo',
      globalName: 'Hugo',
      avatar: null,
    });
  });

  it('[SUCCESS] saves only a hash of the cookie, never the cookie', () => {
    const { store, saved } = memoryStore();

    const { token } = createSessionService(store).start(identity);

    expect(saved.has(token)).toBe(false);
    expect([...saved.keys()][0]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('[SUCCESS] gives a different cookie to every login', () => {
    const sessions = createSessionService(memoryStore().store);

    expect(sessions.start(identity).token).not.toBe(
      sessions.start(identity).token,
    );
  });

  it('[SUCCESS] cleans the expired logins when someone logs in', () => {
    const { store, saved } = memoryStore();
    const sessions = createSessionService(store);
    sessions.start(identity, 1000);

    sessions.start(identity, 1000 + SESSION_TTL_MS + 1);

    expect(saved.size).toBe(1);
  });
});
