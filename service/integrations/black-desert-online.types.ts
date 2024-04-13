export interface SearchParam {
  playerName?: string;
  methodSearch?: MethodSearch;
  guildName?: string;
}

export interface Player {
  familyName: string;
  characterName: string;
  className: string;
  characterLevel: string;
  guildName: string;
  website: string;
}

export enum MethodSearch {
  FAMILY_NAME = 1,
  CHARACTER_NAME = 2,
}
