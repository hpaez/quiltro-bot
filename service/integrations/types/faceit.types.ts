/** A FACEIT player, checked and in our own shape. */
export interface FaceitPlayer {
  /** Id of the player in FACEIT. */
  id: string;
  /** Nickname in FACEIT. */
  nickname: string;
  /** Avatar. */
  avatar?: string;
  /** Country, as a two-letter code in lower case (`cl`). */
  country?: string;
  /** Page of the player in FACEIT. */
  url: string;
  /** Skill level in CS2, from 1 to 10. */
  level?: number;
  /** Elo in CS2. */
  elo?: number;
  /** FACEIT region of the player in CS2 (`SA`). */
  region?: string;
}

/** Numbers of a player in one map. */
export interface FaceitMapStats {
  /** Name of the map (`Mirage`). */
  map: string;
  /** Matches played there. */
  matches: number;
  /** Percent of those matches won. */
  winRate?: number;
  /** Average kills per death there. */
  kd?: number;
}

/** Lifetime numbers of a player in CS2. */
export interface FaceitStats {
  /** Matches played. */
  matches?: number;
  /** Percent of matches won. */
  winRate?: number;
  /** Average kills per death. */
  kd?: number;
  /** Average percent of kills with a headshot. */
  headshots?: number;
  /** Longest win streak. */
  longestStreak?: number;
  /** Results of the latest matches, the oldest first; `true` is a win. */
  recentResults: boolean[];
  /** Numbers by map. */
  maps: FaceitMapStats[];
}
