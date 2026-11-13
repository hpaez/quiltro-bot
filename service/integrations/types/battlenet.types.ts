/** Version of World of Warcraft a character plays. */
export enum WowVersion {
  Retail = 'retail',
  Forever = 'forever',
}

/** Battle.net region of a character. */
export enum WowRegion {
  Us = 'us',
  Eu = 'eu',
}

/** Side a character plays for, as Blizzard names it. */
export enum WowFaction {
  Alliance = 'ALLIANCE',
  Horde = 'HORDE',
}

/** Where to find a character in the Battle.net API. */
export interface WowCharacterRef {
  /** Retail or Forever. */
  version: WowVersion;
  /** Region of the character. */
  region: WowRegion;
  /** Name in lower case; in Forever, `name-surname`. */
  name: string;
  /** Slug of the realm (`area-52`); only retail has realms. */
  realm?: string;
}

/** A realm of a region. */
export interface WowRealm {
  /** Name as the game shows it (`Quel'Thalas`). */
  name: string;
  /** Slug the API uses (`quelthalas`). */
  slug: string;
}

/** A character, checked and in our own shape. Anything the API does not send is left out. */
export interface WowCharacter {
  /** Name of the character; in Forever, with its surname. */
  name: string;
  /** Level. */
  level?: number;
  /** Race (`Orco`). */
  race?: string;
  /** Class (`Chamán`). */
  className?: string;
  /** Id of the class; it sets the color of the embed. */
  classId?: number;
  /** Active specialization (`Mejora`). */
  spec?: string;
  /** Alliance or Horde. */
  faction?: WowFaction;
  /** Name of the faction in Spanish (`Horda`). */
  factionName?: string;
  /** Name of the guild. */
  guild?: string;
  /** Realm in retail, or ruleset in Forever. */
  realm?: string;
  /** Item level of what the character has equipped. */
  itemLevel?: number;
  /** Achievement points. */
  achievementPoints?: number;
  /** Last time the character logged out, in milliseconds since 1970. */
  lastLogin?: number;
}

/** Pictures of a character. */
export interface WowCharacterMedia {
  /** Small square face. */
  avatar?: string;
  /** Wide picture of the upper body. */
  inset?: string;
}

/** Client ID and secret of the Battle.net app of the bot. */
export interface BattlenetCredentials {
  /** Client ID. */
  id: string;
  /** Client secret. */
  secret: string;
}
