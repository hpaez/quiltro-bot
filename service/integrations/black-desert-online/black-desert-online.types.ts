/** How the Black Desert Online site searches players (`searchType` query param). */
export const SearchMethod = {
  FamilyName: 1,
  CharacterName: 2,
} as const;

/** One of the values of {@link SearchMethod}. */
export type SearchMethod = (typeof SearchMethod)[keyof typeof SearchMethod];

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
  /** Absolute link to the player's profile. */
  website: string;
}
