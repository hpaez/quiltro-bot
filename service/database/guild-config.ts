import type { DatabaseSync } from 'node:sqlite';

/** Settings of each server (guild), stored as text under a key. */
export interface GuildConfigStore {
  /** @returns The value of a setting, or `undefined` when it was never set. */
  get(guildId: string, key: string): string | undefined;
  /** Creates the setting or overwrites it. */
  set(guildId: string, key: string, value: string): void;
  /** @returns Whether the setting existed. */
  remove(guildId: string, key: string): boolean;
  /** @returns Every setting of a server. */
  all(guildId: string): Record<string, string>;
  /** Deletes every setting of a server (for example when the bot leaves it). @returns How many were deleted. */
  removeGuild(guildId: string): number;
}

/**
 * Builds the access to the `guild_config` table.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createGuildConfigStore(db: DatabaseSync): GuildConfigStore {
  const select = db.prepare(
    'SELECT value FROM guild_config WHERE guild_id = ? AND key = ?',
  );
  const upsert = db.prepare(
    `INSERT INTO guild_config (guild_id, key, value) VALUES (?, ?, ?)
     ON CONFLICT (guild_id, key) DO UPDATE SET
       value = excluded.value,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  );
  const deleteOne = db.prepare(
    'DELETE FROM guild_config WHERE guild_id = ? AND key = ?',
  );
  const selectAll = db.prepare(
    'SELECT key, value FROM guild_config WHERE guild_id = ?',
  );
  const deleteAll = db.prepare('DELETE FROM guild_config WHERE guild_id = ?');

  return {
    get: (guildId, key) =>
      (select.get(guildId, key) as { value: string } | undefined)?.value,

    set: (guildId, key, value) => {
      upsert.run(guildId, key, value);
    },

    remove: (guildId, key) => Number(deleteOne.run(guildId, key).changes) > 0,

    all: guildId =>
      Object.fromEntries(
        (selectAll.all(guildId) as { key: string; value: string }[]).map(
          row => [row.key, row.value],
        ),
      ),

    removeGuild: guildId => Number(deleteAll.run(guildId).changes),
  };
}
