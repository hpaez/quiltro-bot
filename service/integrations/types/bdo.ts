/** How the Black Desert Online site searches players (`searchType` query param). */
export const SearchMethod = {
  CharacterName: 1,
  FamilyName: 2,
} as const;

/** One of the values of {@link SearchMethod}. */
export type SearchMethod = (typeof SearchMethod)[keyof typeof SearchMethod];

/** The character the player marked as `Personaje principal` on the profile. */
export interface BdoMainCharacter {
  /** Name of the character. */
  characterName: string;
  /** Class of the character. */
  className: string;
  /** Level as the site writes it (`61`, `Lv61` or `LvPrivado`); may be empty. */
  characterLevel: string;
  /** Absolute URL of the class portrait, when the page has one. */
  classImage?: string;
  /** Absolute URL of the class icon (SVG), when the page has one. */
  classIcon?: string;
}

/** Extra data read from the player's profile page (best effort). */
export interface BdoProfileDetails {
  /** Main character of the profile; `undefined` when the page does not mark one. */
  mainCharacter?: BdoMainCharacter;
  /** Date the family (clan) was created, as `21/11/2019` (without the site's time zone suffix). */
  createdAt?: string;
  /** Highest Attack + Defense of the player; `undefined` when private or missing. */
  attackDefense?: number;
}

/** A player found on the Black Desert Online site (first search result). */
export interface BdoPlayer {
  /** Family name (the account name). */
  familyName: string;
  /** Name of the main character. */
  characterName: string;
  /** Class of the main character. */
  className: string;
  /** Level of the main character, as the site writes it. */
  characterLevel: string;
  /** Guild name; empty when the player has no guild. */
  guildName: string;
  /** Absolute URL of the class portrait the site shows next to the character. */
  classImage?: string;
  /** Absolute URL of the class icon (SVG) the site shows next to the class name. */
  classIcon?: string;
  /** Absolute link to the player's profile. */
  website: string;
}

/** A guild found on the Black Desert Online site (the site only matches the exact name). */
export interface BdoGuild {
  /** Guild name as the site writes it. */
  name: string;
  /** Name of the guild master; empty when the site hides it. */
  leaderName: string;
  /** Absolute link to the guild master's profile, when the site gives one. */
  leaderUrl?: string;
  /** Date the guild was created, as `30/07/2023` (without the site's time zone suffix). */
  createdAt: string;
  /** Number of members; `undefined` when the site hides it. */
  memberCount?: number;
  /** Territory the guild occupies, as the site writes it; empty when it has none. */
  occupation?: string;
  /** Absolute link to the guild page. */
  website: string;
}
