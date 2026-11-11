/** XP of a member in a server. */
export interface LevelRow {
  userId: string;
  xp: number;
  messages: number;
  /** Milliseconds since the epoch of the last message that gave XP. */
  lastXpAt: number;
}

/** A reminder that waits for its time. */
export interface Reminder {
  id: number;
  userId: string;
  /** Channel where it was asked, `null` when it was asked in a private chat. */
  channelId: string | null;
  text: string;
  /** Milliseconds since the epoch. */
  dueAt: number;
}

/** How a member answered an event. */
export type RsvpStatus = 'yes' | 'maybe' | 'no';

/** A game night or meeting that members answer to. */
export interface ServerEvent {
  id: number;
  guildId: string;
  channelId: string;
  messageId: string | null;
  title: string;
  description: string | null;
  /** Milliseconds since the epoch. */
  startsAt: number;
  /** Most people that can say yes, `null` for no limit. */
  capacity: number | null;
  creatorId: string;
  reminded: boolean;
  cancelled: boolean;
}

/** What it takes to create an event. */
export type NewEvent = Pick<
  ServerEvent,
  | 'guildId'
  | 'channelId'
  | 'title'
  | 'description'
  | 'startsAt'
  | 'capacity'
  | 'creatorId'
>;

/** XP, reminders and events. */
export interface CommunityStore {
  getLevel(guildId: string, userId: string): LevelRow | undefined;
  /** Adds XP (and one message) to a member. @returns The member after the change. */
  addXp(guildId: string, userId: string, amount: number, now: number): LevelRow;
  /** @returns The members with the most XP, first the best. */
  topLevels(guildId: string, limit: number): LevelRow[];
  /** @returns The place of a member in the ranking, from 1. */
  rankOf(guildId: string, userId: string): number;
  /** Forgets the XP of a server. @returns How many members it had. */
  resetLevels(guildId: string): number;

  addReminder(reminder: Omit<Reminder, 'id'>): number;
  /** @returns The reminders whose time has come. */
  dueReminders(now: number): Reminder[];
  remindersOf(userId: string): Reminder[];
  /** @returns Whether it existed (and was of that user). */
  removeReminder(id: number, userId?: string): boolean;

  createEvent(event: NewEvent): number;
  getEvent(id: number): ServerEvent | undefined;
  setEventMessage(id: number, messageId: string): void;
  /** @returns Whether the event existed and was not cancelled. */
  cancelEvent(id: number): boolean;
  upcomingEvents(guildId: string, now: number): ServerEvent[];
  /** @returns Events that start within `windowMs` and have not been reminded. */
  eventsToRemind(now: number, windowMs: number): ServerEvent[];
  markReminded(id: number): void;
  setRsvp(eventId: number, userId: string, status: RsvpStatus): void;
  /** @returns Who answered what, in the order they answered. */
  rsvps(eventId: number): { userId: string; status: RsvpStatus }[];
}

/** A row of `levels`, as SQLite returns it. */
export interface LevelDbRow {
  /** Discord id of the member. */
  user_id: string;
  /** Experience points in that server. */
  xp: number;
  /** Messages that gave experience. */
  messages: number;
  /** When the member last got experience (milliseconds since 1970). */
  last_xp_at: number;
}

/** A row of `reminders`, as SQLite returns it. */
export interface ReminderDbRow {
  id: number;
  /** Discord id of who asked for the reminder. */
  user_id: string;
  /** Where to post it when their direct messages are closed; `null` when asked in a DM. */
  channel_id: string | null;
  /** What to remind. */
  text: string;
  /** When to remind it (milliseconds since 1970). */
  due_at: number;
}

/** A row of `events`, as SQLite returns it. */
export interface EventDbRow {
  id: number;
  guild_id: string;
  /** Channel where the event was announced. */
  channel_id: string;
  /** Message of the event, with its buttons; `null` until it is posted. */
  message_id: string | null;
  title: string;
  description: string | null;
  /** When it starts (milliseconds since 1970). */
  starts_at: number;
  /** Most people that can say yes; `null` for no limit. */
  capacity: number | null;
  /** Discord id of who created it. */
  creator_id: string;
  /** `1` once the reminder before it started was sent, `0` before. */
  reminded: number;
  /** `1` when it was cancelled, `0` otherwise. */
  cancelled: number;
}
