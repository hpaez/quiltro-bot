/** XP of a member in a server. */
export interface LevelRow {
  userId: string;
  xp: number;
  messages: number;
  /** Milliseconds since the epoch of the last message that gave XP. */
  lastXpAt: number;
}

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

/** How many members are above somebody in the ranking, as SQLite returns it. */
export interface RankDbRow {
  /** Members with more experience. */
  above: number;
}
