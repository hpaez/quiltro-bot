import type { DatabaseSync } from 'node:sqlite';
import type {
  ConfigDbRow,
  ConfigValueRow,
  GuildConfigStore,
} from './types/guild-config.types';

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
      (select.get(guildId, key) as unknown as ConfigValueRow | undefined)
        ?.value,

    set: (guildId, key, value) => {
      upsert.run(guildId, key, value);
    },

    remove: (guildId, key) => Number(deleteOne.run(guildId, key).changes) > 0,

    all: guildId =>
      Object.fromEntries(
        (selectAll.all(guildId) as unknown as ConfigDbRow[]).map(row => [
          row.key,
          row.value,
        ]),
      ),

    removeGuild: guildId => Number(deleteAll.run(guildId).changes),
  };
}
