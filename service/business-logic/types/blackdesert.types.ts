/** Data of the blackdesert embeds, ready to show. */

/** What the Black Desert Online search embeds show about a player. */
export interface BlackDesertPlayerEmbedData {
  /** Family name (the account name). */
  familyName: string;
  /** Name of the main character. */
  characterName: string;
  /** Class of the main character. */
  className: string;
  /** Level of the main character (`61`, or `🔒 Privado`). */
  characterLevel: string;
  /** Guild name (`Sin guild` when the player has none, `🔒 Privado` when hidden). */
  guildName: string;
  /** Link to the guild page; only when the player has a visible guild. */
  guildUrl?: string;
  /** URL of the class icon (SVG) on the official site, when available. */
  classIcon?: string;
  /** Whether the character shown is the one marked as the main character. */
  isMainCharacter: boolean;
  /** Date the family (clan) was created (`21/11/2019`); `🔒 Privado` when hidden. */
  createdAt: string;
  /** Gear Score line: `half (full ATQ+DEF)`; `🔒 Privado` when hidden. */
  gearScore: string;
  /** Class portrait shown next to the class name (as thumbnail), when available. */
  classImage?: string;
  /** Whether the player hides their level or guild. */
  isPrivate: boolean;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
  /** Link to the player's profile. */
  website: string;
}

/** What the Black Desert Online guild search embed shows about a guild. */
export interface BlackDesertGuildEmbedData {
  /** Guild name. */
  name: string;
  /** Guild master (`🔒 Privado` when the site hides it). */
  leaderName: string;
  /** Link to the guild master's profile, when the site gives one. */
  leaderUrl?: string;
  /** Date the guild was created (`30/07/2023`). */
  createdAt: string;
  /** Number of members (`98`, or `🔒 Privado` when hidden). */
  memberCount: string;
  /** Territory the guild occupies, or `Sin territorio` / `Sin datos`. */
  occupation: string;
  /** Whether the guild occupies a territory right now. */
  hasTerritory: boolean;
  /** Whether the guild hides its leader or its member count. */
  isPrivate: boolean;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
  /** Link to the guild page. */
  website: string;
}
