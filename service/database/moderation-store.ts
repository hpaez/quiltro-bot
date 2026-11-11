import type { DatabaseSync } from 'node:sqlite';
import type {
  ModCase,
  ModerationStore,
  Ticket,
} from './types/moderation-store.types';
import type { CaseDbRow, TicketDbRow } from './types/moderation-store.types';

/**
 * @param row - A row of `mod_cases`.
 * @returns The case, with the names the bot uses.
 */
const toCase = (row: CaseDbRow): ModCase => ({
  id: row.id,
  guildId: row.guild_id,
  userId: row.user_id,
  moderatorId: row.moderator_id,
  action: row.action,
  reason: row.reason,
  createdAt: row.created_at,
});

/**
 * @param row - A row of `tickets`.
 * @returns The ticket, with the names the bot uses.
 */
const toTicket = (row: TicketDbRow): Ticket => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  userId: row.user_id,
  status: row.status,
  createdAt: row.created_at,
});

/**
 * Builds the access to moderation cases, tickets and the use of the AI command.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createModerationStore(db: DatabaseSync): ModerationStore {
  const insertCase = db.prepare(
    `INSERT INTO mod_cases (guild_id, user_id, moderator_id, action, reason)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const selectUserCases = db.prepare(
    'SELECT * FROM mod_cases WHERE guild_id = ? AND user_id = ? ORDER BY id DESC',
  );
  const selectRecentCases = db.prepare(
    'SELECT * FROM mod_cases WHERE guild_id = ? ORDER BY id DESC LIMIT ?',
  );

  const insertTicket = db.prepare(
    'INSERT INTO tickets (guild_id, channel_id, user_id) VALUES (?, ?, ?)',
  );
  const selectOpenTicket = db.prepare(
    "SELECT * FROM tickets WHERE guild_id = ? AND user_id = ? AND status = 'open'",
  );
  const selectTicket = db.prepare('SELECT * FROM tickets WHERE channel_id = ?');
  const updateTicket = db.prepare(
    "UPDATE tickets SET status = 'closed' WHERE channel_id = ? AND status = 'open'",
  );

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
    (selectUse.get(userId, day) as { count: number } | undefined)?.count ?? 0;

  return {
    addCase: entry =>
      Number(
        insertCase.run(
          entry.guildId,
          entry.userId,
          entry.moderatorId,
          entry.action,
          entry.reason ?? null,
        ).lastInsertRowid,
      ),

    casesOf: (guildId, userId) =>
      (selectUserCases.all(guildId, userId) as unknown as CaseDbRow[]).map(
        toCase,
      ),

    recentCases: (guildId, limit) =>
      (selectRecentCases.all(guildId, limit) as unknown as CaseDbRow[]).map(
        toCase,
      ),

    createTicket: (guildId, channelId, userId) =>
      Number(insertTicket.run(guildId, channelId, userId).lastInsertRowid),

    openTicketOf: (guildId, userId) => {
      const row = selectOpenTicket.get(guildId, userId) as
        TicketDbRow | undefined;
      return row ? toTicket(row) : undefined;
    },

    ticketByChannel: channelId => {
      const row = selectTicket.get(channelId) as TicketDbRow | undefined;
      return row ? toTicket(row) : undefined;
    },

    closeTicket: channelId => Number(updateTicket.run(channelId).changes) > 0,

    addAiUse: (userId, day) => {
      upsertUse.run(userId, day);
      deleteOldUse.run(day);
      return usesOf(userId, day);
    },

    aiUsesOf: usesOf,
  };
}
