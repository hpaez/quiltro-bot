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
