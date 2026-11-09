import type { DatabaseSync } from 'node:sqlite';
import type { SessionStore, WebSession } from './types/session-store.types';

interface SessionDbRow {
  user_id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  expires_at: number;
}

/**
 * Builds the access to the logins of the web dashboard.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createSessionStore(db: DatabaseSync): SessionStore {
  const insert = db.prepare(
    `INSERT INTO web_sessions (token_hash, user_id, username, global_name, avatar, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const select = db.prepare('SELECT * FROM web_sessions WHERE token_hash = ?');
  const remove = db.prepare('DELETE FROM web_sessions WHERE token_hash = ?');
  const purge = db.prepare('DELETE FROM web_sessions WHERE expires_at < ?');

  return {
    add: (tokenHash, session) => {
      insert.run(
        tokenHash,
        session.userId,
        session.username,
        session.globalName,
        session.avatar,
        session.expiresAt,
      );
    },

    find: tokenHash => {
      const row = select.get(tokenHash) as SessionDbRow | undefined;
      if (!row) return undefined;

      const session: WebSession = {
        userId: row.user_id,
        username: row.username,
        globalName: row.global_name,
        avatar: row.avatar,
        expiresAt: row.expires_at,
      };
      return session;
    },

    remove: tokenHash => remove.run(tokenHash).changes > 0,

    purgeExpired: now => Number(purge.run(now).changes),
  };
}
