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
