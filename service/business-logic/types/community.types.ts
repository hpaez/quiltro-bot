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

/** What to change in how a server welcomes new members; what is left out stays as it is. */
export interface WelcomeSettingsChanges {
  /** Channel of the welcome; `null` turns it off. */
  channelId?: string | null;
  /** Text of the welcome; `null` goes back to the default one. */
  message?: string | null;
  /** Role given to new members; `null` gives none. */
  roleId?: string | null;
}

/** What fills the places of a welcome message. */
export interface WelcomeValues {
  /** Goes in `{user}`: the mention of the new member. */
  user: string;
  /** Goes in `{server}`: the name of the server. */
  server: string;
  /** Goes in `{count}`: how many members the server has now. */
  count: number;
}

/** Somebody who just joined a server. */
export interface NewMember {
  /** Who joined. */
  userId: string;
  /** Name of the server they joined. */
  serverName: string;
  /** How many members the server has now. */
  memberCount: number;
}
