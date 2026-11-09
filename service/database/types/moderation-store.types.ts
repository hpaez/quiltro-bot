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

/** A private channel opened by a member to talk with the staff. */
export interface Ticket {
  id: number;
  guildId: string;
  channelId: string;
  userId: string;
  status: 'open' | 'closed';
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

  /** @returns The number of the ticket. */
  createTicket(guildId: string, channelId: string, userId: string): number;
  openTicketOf(guildId: string, userId: string): Ticket | undefined;
  ticketByChannel(channelId: string): Ticket | undefined;
  /** @returns Whether it was open. */
  closeTicket(channelId: string): boolean;

  /** Counts one more use of the AI command today. @returns How many uses that user has today. */
  addAiUse(userId: string, day: string): number;
  aiUsesOf(userId: string, day: string): number;
}
