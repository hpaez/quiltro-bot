/** A person logged in to the web dashboard. */
export interface WebSession {
  /** Discord id of the person. */
  userId: string;
  /** Discord username. */
  username: string;
  /** Display name, when they set one. */
  globalName: string | null;
  /** Hash of their avatar picture, when they have one. */
  avatar: string | null;
  /** When the login stops working (milliseconds since the epoch). */
  expiresAt: number;
}

/** The logins of the web dashboard. */
export interface SessionStore {
  /** Saves a login under the hash of its cookie. */
  add(tokenHash: string, session: WebSession): void;
  /** @returns The login with that cookie hash, even if it already expired. */
  find(tokenHash: string): WebSession | undefined;
  /** Ends a login. @returns Whether it existed. */
  remove(tokenHash: string): boolean;
  /** Deletes the logins that expired before `now`. @returns How many were deleted. */
  purgeExpired(now: number): number;
}
