/** How the Black Desert Online site searches players (`searchType` query param). */
export const SearchMethod = {
  FamilyName: 1,
  CharacterName: 2,
} as const;

export type SearchMethod = (typeof SearchMethod)[keyof typeof SearchMethod];

export interface BdoPlayer {
  familyName: string;
  characterName: string;
  className: string;
  characterLevel: string;
  guildName: string;
  website: string;
}
