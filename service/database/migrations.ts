import type { DatabaseSync } from 'node:sqlite';

/**
 * Changes to the schema, in order. The position in the list is the schema
 * version (`PRAGMA user_version`). Never edit one that already ran in
 * production: add a new one at the end.
 */
export const migrations: readonly string[] = [
  // 1: settings of each server, as key/value pairs.
  `CREATE TABLE guild_config (
    guild_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (guild_id, key)
  ) WITHOUT ROWID`,

  // 2: saved playlists of each user, and what each server played lately.
  `CREATE TABLE playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (user_id, name)
  );
  CREATE TABLE playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists (id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    uri TEXT,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (playlist_id, position)
  ) WITHOUT ROWID;
  CREATE TABLE play_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    uri TEXT,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    requester_id TEXT,
    played_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX play_history_guild ON play_history (guild_id, id DESC)`,

  // 3: community: XP, reminders and events with RSVP.
  `CREATE TABLE levels (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    messages INTEGER NOT NULL DEFAULT 0,
    last_xp_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id)
  ) WITHOUT ROWID;
  CREATE TABLE reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    channel_id TEXT,
    text TEXT NOT NULL,
    due_at INTEGER NOT NULL
  );
  CREATE INDEX reminders_due ON reminders (due_at);
  CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    message_id TEXT,
    title TEXT NOT NULL,
    description TEXT,
    starts_at INTEGER NOT NULL,
    capacity INTEGER,
    creator_id TEXT NOT NULL,
    reminded INTEGER NOT NULL DEFAULT 0,
    cancelled INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE event_rsvps (
    event_id INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('yes', 'maybe', 'no')),
    PRIMARY KEY (event_id, user_id)
  )`,

  // 4: subscriptions: YouTube channels, Twitch streamers and free games, with what was already announced.
  `CREATE TABLE feeds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('youtube', 'twitch', 'freegames')),
    target TEXT NOT NULL,
    label TEXT NOT NULL,
    state TEXT,
    UNIQUE (guild_id, kind, target)
  );
  CREATE TABLE feed_seen (
    feed_id INTEGER NOT NULL REFERENCES feeds (id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    PRIMARY KEY (feed_id, item_id)
  ) WITHOUT ROWID`,

  // 5: moderation cases, tickets and the daily use of the AI command.
  `CREATE TABLE mod_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    action TEXT NOT NULL,
    reason TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX mod_cases_user ON mod_cases (guild_id, user_id);
  CREATE TABLE tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE TABLE ai_usage (
    user_id TEXT NOT NULL,
    day TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
  ) WITHOUT ROWID`,

  // 6: logins of the web dashboard. Only a hash of the cookie is kept, never the cookie itself.
  `CREATE TABLE web_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    global_name TEXT,
    avatar TEXT,
    expires_at INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX web_sessions_expiry ON web_sessions (expires_at)`,
];

/**
 * @param db - The open database.
 * @returns The schema version it is at (`0` for a new database).
 */
export function schemaVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get() as
    { user_version: number } | undefined;
  return row?.user_version ?? 0;
}

/**
 * Brings the schema up to date, running only the migrations that are missing.
 * Each one runs in its own transaction, together with the version bump.
 *
 * @param db - The open database.
 * @returns How many migrations were applied.
 * @throws When the database comes from a newer version of the bot.
 */
export function migrate(db: DatabaseSync): number {
  const current = schemaVersion(db);

  if (current > migrations.length) {
    throw new Error(
      `The database is at version ${current} but this bot only knows up to ${migrations.length}`,
    );
  }

  let applied = 0;

  for (const [index, sql] of migrations.entries()) {
    if (index < current) continue;

    db.exec('BEGIN');
    try {
      db.exec(sql);
      // The version is a number we control, so it is safe to put in the statement.
      db.exec(`PRAGMA user_version = ${index + 1}`);
      db.exec('COMMIT');
      applied += 1;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return applied;
}
