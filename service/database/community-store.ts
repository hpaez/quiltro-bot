import type { DatabaseSync } from 'node:sqlite';
import type { CommunityStore, LevelRow } from './types/community-store.types';
import type { LevelDbRow } from './types/community-store.types';
import type { RankDbRow } from './types/community-store.types';

/**
 * @param row - A row of `levels`.
 * @returns The level, with the names the bot uses.
 */
const toLevel = (row: LevelDbRow): LevelRow => ({
  userId: row.user_id,
  xp: row.xp,
  messages: row.messages,
  lastXpAt: row.last_xp_at,
});

/**
 * Builds the access to XP, reminders and events.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createCommunityStore(db: DatabaseSync): CommunityStore {
  const selectLevel = db.prepare(
    'SELECT user_id, xp, messages, last_xp_at FROM levels WHERE guild_id = ? AND user_id = ?',
  );
  const upsertXp = db.prepare(
    `INSERT INTO levels (guild_id, user_id, xp, messages, last_xp_at) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT (guild_id, user_id) DO UPDATE SET
       xp = xp + excluded.xp, messages = messages + 1, last_xp_at = excluded.last_xp_at`,
  );
  const selectTop = db.prepare(
    `SELECT user_id, xp, messages, last_xp_at FROM levels WHERE guild_id = ?
     ORDER BY xp DESC, user_id LIMIT ?`,
  );
  const selectRank = db.prepare(
    `SELECT count(*) AS above FROM levels
     WHERE guild_id = ? AND xp > (SELECT xp FROM levels WHERE guild_id = ? AND user_id = ?)`,
  );
  const deleteLevels = db.prepare('DELETE FROM levels WHERE guild_id = ?');

  return {
    getLevel: (guildId, userId) => {
      const row = selectLevel.get(guildId, userId) as LevelDbRow | undefined;
      return row ? toLevel(row) : undefined;
    },

    addXp: (guildId, userId, amount, now) => {
      upsertXp.run(guildId, userId, amount, now);
      return toLevel(selectLevel.get(guildId, userId) as unknown as LevelDbRow);
    },

    topLevels: (guildId, limit) =>
      (selectTop.all(guildId, limit) as unknown as LevelDbRow[]).map(toLevel),

    rankOf: (guildId, userId) => {
      if (!selectLevel.get(guildId, userId)) {
        return 0;
      }
      return (
        (selectRank.get(guildId, guildId, userId) as unknown as RankDbRow)
          .above + 1
      );
    },

    resetLevels: guildId => Number(deleteLevels.run(guildId).changes),
  };
}
