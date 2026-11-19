import type { DatabaseSync } from 'node:sqlite';
import type { GuildDataStore, GuildIdDbRow } from './types/guild-data.types';

/**
 * Builds the access to everything stored per server: its settings, its history
 * of songs and its subscriptions. The playlists belong to users, not to
 * servers, so they stay.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createGuildDataStore(db: DatabaseSync): GuildDataStore {
  const deleteSettings = db.prepare(
    'DELETE FROM guild_config WHERE guild_id = ?',
  );
  const deleteHistory = db.prepare(
    'DELETE FROM play_history WHERE guild_id = ?',
  );
  const deleteFeeds = db.prepare('DELETE FROM feeds WHERE guild_id = ?');
  const selectGuilds = db.prepare(
    `SELECT guild_id FROM guild_config
     UNION SELECT guild_id FROM play_history
     UNION SELECT guild_id FROM feeds
     ORDER BY guild_id`,
  );

  return {
    purgeGuild: guildId => {
      db.exec('BEGIN');
      try {
        const purge = {
          settings: Number(deleteSettings.run(guildId).changes),
          history: Number(deleteHistory.run(guildId).changes),
          feeds: Number(deleteFeeds.run(guildId).changes),
        };
        db.exec('COMMIT');
        return purge;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },

    storedGuildIds: () =>
      (selectGuilds.all() as unknown as GuildIdDbRow[]).map(
        row => row.guild_id,
      ),
  };
}
