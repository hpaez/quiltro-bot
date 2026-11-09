import type {
  RsvpStatus,
  ServerEvent,
} from '../../database/types/community-store.types';

/** What a server chose for its welcome. */
export interface WelcomeSettings {
  /** Where the welcome goes; without it nobody is welcomed with a message. */
  channelId: string | undefined;
  /** The text, with `{user}`, `{server}` and `{count}` where the values go. */
  message: string;
  /** Role every new member gets. */
  roleId: string | undefined;
}

/** What to do when somebody joins a server. */
export interface WelcomePlan {
  channelId: string | undefined;
  text: string | undefined;
  roleId: string | undefined;
}

/** What a role looks like to the checks that decide if the bot may give it. */
export interface RoleInfo {
  id: string;
  /** The `@everyone` role has the id of its server. */
  guildId: string;
  managed: boolean;
  position: number;
  permissions: { has(permission: bigint): boolean };
}

/** The result of giving someone XP for a message. */
export interface XpResult {
  level: number;
  leveledUp: boolean;
}

/** How a member is doing in the ranking of a server. */
export interface RankCard {
  userId: string;
  level: number;
  xp: number;
  /** XP earned inside the current level. */
  xpInLevel: number;
  /** XP that the current level takes to complete. */
  xpForLevel: number;
  /** Place in the ranking, from 1. */
  rank: number;
  messages: number;
}

/** A line of the ranking. */
export interface LeaderboardEntry {
  userId: string;
  level: number;
  xp: number;
}

/** A reminder that was just created. */
export interface CreatedReminder {
  id: number;
  dueAt: number;
}

/** An event and who answered it. */
export interface EventSummary {
  event: ServerEvent;
  yes: string[];
  maybe: string[];
  no: string[];
}

/** What it takes to create an event from a command. */
export interface EventRequest {
  guildId: string;
  channelId: string;
  creatorId: string;
  title: string;
  /** Written the Chilean way: `25-12-2026 21:30`. */
  when: string;
  description: string | null;
  capacity: number | null;
}

/** An event that is about to start, and who said they come. */
export interface EventReminder {
  event: ServerEvent;
  going: string[];
}

export type { RsvpStatus };
