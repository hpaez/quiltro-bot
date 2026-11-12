import type { ModCase } from '../../database/types/moderation-store.types';

/** What the hierarchy check needs to know about the people of an action. */
export interface ActionPeople {
  /** Who does the action. */
  actorId: string;
  /** Who receives it. */
  targetId: string;
  /** The bot itself. */
  botId: string;
  /** The owner of the server, whom nobody can sanction. */
  ownerId: string;
  /** Position of the highest role of who does the action. */
  actorPosition: number;
  /** Position of the highest role of the target; missing when they are not in the server. */
  targetPosition: number | undefined;
  /** Position of the highest role of the bot. */
  botPosition: number;
}

/** An action of moderation to write in the history of a server. */
export interface NewCase {
  /** The server. */
  guildId: string;
  /** The member it was done to. */
  userId: string;
  /** Who did it. */
  moderatorId: string;
  /** What was done (`warn`, `timeout`, `kick`, `ban`...). */
  action: string;
  /** Why, when a reason was given. */
  reason: string | undefined;
}

/** The history of moderation of a member. */
export interface MemberHistory {
  /** The last cases, newest first. */
  cases: ModCase[];
  /** How many cases there are in all. */
  total: number;
  /** How many of them are warnings. */
  warnings: number;
}
