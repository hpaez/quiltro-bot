/** A moderation action taken on a member. */
export interface ModCase {
  id: number;
  guildId: string;
  userId: string;
  moderatorId: string;
  /** `warn`, `timeout`, `kick`, `ban`... */
  action: string;
  reason: string | null;
  /** ISO timestamp. */
  createdAt: string;
}

/** Cases, tickets and the daily use of the AI command. */
export interface ModerationStore {
  /** @returns The number of the case. */
  addCase(
    entry: Pick<ModCase, 'guildId' | 'userId' | 'moderatorId' | 'action'> & {
      reason: string | undefined;
    },
  ): number;
  /** @returns The cases of a member, newest first. */
  casesOf(guildId: string, userId: string): ModCase[];
  /** @returns The cases of a server, newest first. */
  recentCases(guildId: string, limit: number): ModCase[];

  /** Counts one more use of the AI command today. @returns How many uses that user has today. */
  addAiUse(userId: string, day: string): number;
  aiUsesOf(userId: string, day: string): number;
}

/** A row of `mod_cases`, as SQLite returns it. */
export interface CaseDbRow {
  id: number;
  guild_id: string;
  /** Discord id of the member the action was taken on. */
  user_id: string;
  /** Discord id of who took it. */
  moderator_id: string;
  /** `warn`, `timeout`, `kick`, `ban`... */
  action: string;
  reason: string | null;
  /** ISO timestamp. */
  created_at: string;
}

/** How many times somebody asked the AI in a day, as SQLite returns it. */
export interface UseCountDbRow {
  /** Questions asked that day. */
  count: number;
}
