import type { DatabaseSync } from 'node:sqlite';
import type { AiUsageStore, UseCountDbRow } from './types/ai-usage-store.types';

/**
 * Builds the access to the daily use of the AI command.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createAiUsageStore(db: DatabaseSync): AiUsageStore {
  const upsertUse = db.prepare(
    `INSERT INTO ai_usage (user_id, day, count) VALUES (?, ?, 1)
     ON CONFLICT (user_id, day) DO UPDATE SET count = count + 1`,
  );
  const selectUse = db.prepare(
    'SELECT count FROM ai_usage WHERE user_id = ? AND day = ?',
  );
  const deleteOldUse = db.prepare('DELETE FROM ai_usage WHERE day < ?');

  /**
   * @param userId - Discord id of the person.
   * @param day - The day (`YYYY-MM-DD`).
   * @returns How many times the person asked the AI that day.
   */
  const usesOf = (userId: string, day: string): number =>
    (selectUse.get(userId, day) as unknown as UseCountDbRow | undefined)
      ?.count ?? 0;

  return {
    addAiUse: (userId, day) => {
      upsertUse.run(userId, day);
      deleteOldUse.run(day);
      return usesOf(userId, day);
    },

    aiUsesOf: usesOf,
  };
}
