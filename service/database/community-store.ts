import type { DatabaseSync } from 'node:sqlite';
import type {
  CommunityStore,
  LevelRow,
  Reminder,
  RsvpStatus,
  ServerEvent,
} from './types/community-store.types';

interface LevelDbRow {
  user_id: string;
  xp: number;
  messages: number;
  last_xp_at: number;
}

interface ReminderDbRow {
  id: number;
  user_id: string;
  channel_id: string | null;
  text: string;
  due_at: number;
}

interface EventDbRow {
  id: number;
  guild_id: string;
  channel_id: string;
  message_id: string | null;
  title: string;
  description: string | null;
  starts_at: number;
  capacity: number | null;
  creator_id: string;
  reminded: number;
  cancelled: number;
}

const toLevel = (row: LevelDbRow): LevelRow => ({
  userId: row.user_id,
  xp: row.xp,
  messages: row.messages,
  lastXpAt: row.last_xp_at,
});

const toReminder = (row: ReminderDbRow): Reminder => ({
  id: row.id,
  userId: row.user_id,
  channelId: row.channel_id,
  text: row.text,
  dueAt: row.due_at,
});

const toEvent = (row: EventDbRow): ServerEvent => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  messageId: row.message_id,
  title: row.title,
  description: row.description,
  startsAt: row.starts_at,
  capacity: row.capacity,
  creatorId: row.creator_id,
  reminded: row.reminded === 1,
  cancelled: row.cancelled === 1,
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

  const insertReminder = db.prepare(
    'INSERT INTO reminders (user_id, channel_id, text, due_at) VALUES (?, ?, ?, ?)',
  );
  const selectDue = db.prepare(
    'SELECT * FROM reminders WHERE due_at <= ? ORDER BY due_at',
  );
  const selectReminders = db.prepare(
    'SELECT * FROM reminders WHERE user_id = ? ORDER BY due_at',
  );
  const deleteReminder = db.prepare('DELETE FROM reminders WHERE id = ?');
  const deleteUserReminder = db.prepare(
    'DELETE FROM reminders WHERE id = ? AND user_id = ?',
  );

  const insertEvent = db.prepare(
    `INSERT INTO events (guild_id, channel_id, title, description, starts_at, capacity, creator_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const selectEvent = db.prepare('SELECT * FROM events WHERE id = ?');
  const updateMessage = db.prepare(
    'UPDATE events SET message_id = ? WHERE id = ?',
  );
  const updateCancelled = db.prepare(
    'UPDATE events SET cancelled = 1 WHERE id = ? AND cancelled = 0',
  );
  const selectUpcoming = db.prepare(
    `SELECT * FROM events WHERE guild_id = ? AND cancelled = 0 AND starts_at > ?
     ORDER BY starts_at`,
  );
  const selectToRemind = db.prepare(
    `SELECT * FROM events WHERE cancelled = 0 AND reminded = 0
     AND starts_at > ? AND starts_at <= ? ORDER BY starts_at`,
  );
  const updateReminded = db.prepare(
    'UPDATE events SET reminded = 1 WHERE id = ?',
  );
  const upsertRsvp = db.prepare(
    `INSERT INTO event_rsvps (event_id, user_id, status) VALUES (?, ?, ?)
     ON CONFLICT (event_id, user_id) DO UPDATE SET status = excluded.status`,
  );
  const selectRsvps = db.prepare(
    'SELECT user_id, status FROM event_rsvps WHERE event_id = ? ORDER BY rowid',
  );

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
      // A member without XP has no place in the ranking.
      if (!selectLevel.get(guildId, userId)) return 0;
      return (
        (selectRank.get(guildId, guildId, userId) as { above: number }).above +
        1
      );
    },

    resetLevels: guildId => Number(deleteLevels.run(guildId).changes),

    addReminder: reminder =>
      Number(
        insertReminder.run(
          reminder.userId,
          reminder.channelId,
          reminder.text,
          reminder.dueAt,
        ).lastInsertRowid,
      ),

    dueReminders: now =>
      (selectDue.all(now) as unknown as ReminderDbRow[]).map(toReminder),

    remindersOf: userId =>
      (selectReminders.all(userId) as unknown as ReminderDbRow[]).map(
        toReminder,
      ),

    removeReminder: (id, userId) =>
      Number(
        (userId === undefined
          ? deleteReminder.run(id)
          : deleteUserReminder.run(id, userId)
        ).changes,
      ) > 0,

    createEvent: event =>
      Number(
        insertEvent.run(
          event.guildId,
          event.channelId,
          event.title,
          event.description,
          event.startsAt,
          event.capacity,
          event.creatorId,
        ).lastInsertRowid,
      ),

    getEvent: id => {
      const row = selectEvent.get(id) as EventDbRow | undefined;
      return row ? toEvent(row) : undefined;
    },

    setEventMessage: (id, messageId) => {
      updateMessage.run(messageId, id);
    },

    cancelEvent: id => Number(updateCancelled.run(id).changes) > 0,

    upcomingEvents: (guildId, now) =>
      (selectUpcoming.all(guildId, now) as unknown as EventDbRow[]).map(
        toEvent,
      ),

    eventsToRemind: (now, windowMs) =>
      (selectToRemind.all(now, now + windowMs) as unknown as EventDbRow[]).map(
        toEvent,
      ),

    markReminded: id => {
      updateReminded.run(id);
    },

    setRsvp: (eventId, userId, status) => {
      upsertRsvp.run(eventId, userId, status);
    },

    rsvps: eventId =>
      (
        selectRsvps.all(eventId) as unknown as {
          user_id: string;
          status: RsvpStatus;
        }[]
      ).map(row => ({ userId: row.user_id, status: row.status })),
  };
}
