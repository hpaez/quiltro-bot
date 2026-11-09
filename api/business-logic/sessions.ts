import { createHash, randomBytes } from 'node:crypto';
import type { DiscordIdentity } from '../integrations/types/discord-oauth.types';
import type {
  SessionStore,
  WebSession,
} from '../../service/database/types/session-store.types';

/** How long a login lasts: a week. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;

/** The logins of the website, from the cookie to the person. */
export interface SessionService {
  /**
   * Logs someone in.
   *
   * @param identity - Who Discord says they are.
   * @param now - The current time (milliseconds since the epoch).
   * @returns The value of their cookie and when it stops working.
   */
  start(
    identity: DiscordIdentity,
    now?: number,
  ): { token: string; expiresAt: number };
  /**
   * @param token - Value of the cookie.
   * @param now - The current time (milliseconds since the epoch).
   * @returns Who is logged in with that cookie, or `undefined` when it is unknown or expired.
   */
  resolve(token: string, now?: number): WebSession | undefined;
  /**
   * Logs someone out.
   *
   * @param token - Value of the cookie.
   */
  end(token: string): void;
}

/**
 * @param token - Value of a cookie.
 * @returns What is saved instead of it: if the database leaks, nobody can use the logins.
 */
const hashOf = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/**
 * @param store - Where the logins are kept.
 * @returns The service.
 */
export function createSessionService(store: SessionStore): SessionService {
  return {
    start: (identity, now = Date.now()) => {
      // Expired logins would stay forever otherwise; deleting them now is cheap.
      store.purgeExpired(now);

      const token = randomBytes(TOKEN_BYTES).toString('base64url');
      const expiresAt = now + SESSION_TTL_MS;
      store.add(hashOf(token), {
        userId: identity.id,
        username: identity.username,
        globalName: identity.globalName ?? null,
        avatar: identity.avatar ?? null,
        expiresAt,
      });
      return { token, expiresAt };
    },

    resolve: (token, now = Date.now()) => {
      const session = store.find(hashOf(token));
      if (!session) return undefined;

      if (session.expiresAt <= now) {
        store.remove(hashOf(token));
        return undefined;
      }
      return session;
    },

    end: token => {
      store.remove(hashOf(token));
    },
  };
}
