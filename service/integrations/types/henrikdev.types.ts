/** A Riot ID, the name shown in game: `name#tag`. */
export interface RiotId {
  /** Game name (3-16 characters, may contain spaces). */
  name: string;
  /** Tag after the `#` (3-5 characters). */
  tag: string;
}

/** Every successful HenrikDev answer wraps its payload in `data`. */
export interface HenrikResponse<T> {
  /** HTTP status echoed by the API. */
  status: number;
  /** The payload of the endpoint. */
  data: T;
}

/** A rank as HenrikDev describes it. */
export interface HenrikTier {
  /** Tier number: 0 is unrated, 3 is Iron 1 and 27 is Radiant. */
  id: number;
  /** Tier name (`Diamond 1`). */
  name: string;
}

/** `GET /valorant/v2/account/{name}/{tag}` */
export interface HenrikAccount {
  /** Unique id of the account. */
  puuid: string;
  /** Game name, with the casing the player uses. */
  name: string;
  /** Tag, with the casing the player uses. */
  tag: string;
  /** Region of the account (`na`, `eu`, `ap`, `kr`, `latam`, `br`). */
  region: string;
  /** Account level. */
  account_level: number;
  /** Id of the player card, a valorant-api.com uuid. */
  card: string;
}

/** Position of a player on the regional leaderboard. */
export interface HenrikLeaderboardPlacement {
  /** Place on the leaderboard. */
  rank: number;
}

/** Current competitive state of a player. */
export interface HenrikCurrentMmr {
  /** Current rank. */
  tier: HenrikTier;
  /** Rank rating inside the tier (0-100). */
  rr: number;
  /** Placement games still needed to get a rank (0 when ranked). */
  games_needed_for_rating: number;
  /** Rank shields the player has (they absorb a rank drop). */
  rank_protection_shields: number;
  /** Position on the regional leaderboard; `null` when the player is not on it. */
  leaderboard_placement: HenrikLeaderboardPlacement | null;
}

/** Competitive results of a player in one season. */
export interface HenrikSeasonResult {
  /** Games won in that season. */
  wins: number;
  /** Games played in that season. */
  games: number;
}

/** A competitive season. */
export interface HenrikSeason {
  /** Id of the season. */
  id: string;
  /** Short name of the season (`e9a3`). */
  short: string;
}

/** Best rank a player ever reached. */
export interface HenrikPeak {
  /** Best rank. */
  tier: HenrikTier;
  /** Season where it was reached. */
  season: HenrikSeason;
}

/** `GET /valorant/v3/mmr/{affinity}/{platform}/{name}/{tag}` */
export interface HenrikMmr {
  /** Current competitive state. */
  current: HenrikCurrentMmr;
  /** Competitive results of every season the player has played. */
  seasonal?: HenrikSeasonResult[];
  /** Best rank ever reached; `null` when the player never got one. */
  peak: HenrikPeak | null;
}

/** Competitive wins and losses over every season. */
export interface ValorantRecord {
  /** Games won. */
  wins: number;
  /** Games not won (lost, or drawn). */
  losses: number;
}

/** A Valorant player, in our own shape. */
export interface ValorantPlayer {
  /** Game name. */
  name: string;
  /** Tag after the `#`. */
  tag: string;
  /** Region of the account. */
  region: string;
  /** Account level. */
  level: number;
  /** Id of the player card (valorant-api.com uuid). */
  cardId: string;
  /** Whether the player has a competitive rank. */
  isRanked: boolean;
  /** Current rank name (`Diamond 1`), or `Unrated`. */
  rank: string;
  /** Current tier number (3 is Iron 1, 27 is Radiant); 0 when unranked. */
  tierId: number;
  /** Rank rating inside the tier. */
  rr: number;
  /** Placement games still needed to get a rank. */
  gamesNeeded: number;
  /** Position on the regional leaderboard, when the player is on it. */
  leaderboardRank?: number;
  /** Rank shields the player has. */
  shields: number;
  /** Wins and losses over every season, when the API has any game. */
  record?: ValorantRecord;
  /** Best rank ever reached, when the API knows it. */
  peakRank?: string;
  /** Season of the best rank (`e6a3`), when the API knows it. */
  peakSeason?: string;
}

/** One error of a failed HenrikDev answer. */
export interface HenrikError {
  /** HenrikDev's own error code; a number when it is as expected. */
  code?: unknown;
}

/** Body of a failed HenrikDev answer (`{"errors":[{"code":23,...}]}`). */
export interface HenrikErrorBody {
  /** The errors, the main one first. */
  errors?: HenrikError[];
}

/** Why HenrikDev answered 404 for an account. */
export interface HenrikMissing {
  /** HenrikDev's error code, when it sent one. */
  code?: number;
}
