/** How a match ended for the player. */
export enum LeetifyOutcome {
  Win = 'win',
  Loss = 'loss',
  Tie = 'tie',
}

/** One of the latest matches of a player. */
export interface LeetifyMatch {
  /** Map, as the game names it (`de_dust2`). */
  map: string;
  /** Win, loss or tie. */
  outcome?: LeetifyOutcome;
  /** Rounds won by the team of the player. */
  ownScore?: number;
  /** Rounds won by the other team. */
  enemyScore?: number;
  /** When it ended, as an ISO date. */
  finishedAt?: string;
}

/** A player as Leetify describes it. */
export interface LeetifyProfile {
  /** Name in Leetify. */
  name?: string;
  /** Matches Leetify has. */
  matches?: number;
  /** Share of matches won, from 0 to 1. */
  winRate?: number;
  /** Premier rating (CS Rating). */
  premier?: number;
  /** FACEIT level. */
  faceitLevel?: number;
  /** Wingman rank. */
  wingman?: number;
  /** Aim rating of Leetify, from 0 to 100. */
  aim?: number;
  /** Positioning rating of Leetify, from 0 to 100. */
  positioning?: number;
  /** Utility rating of Leetify, from 0 to 100. */
  utility?: number;
  /** Percent of shots that hit the head. */
  headAccuracy?: number;
  /** Platforms where the player is banned (`faceit`). */
  bans: string[];
  /** Latest matches, the newest first. */
  recentMatches: LeetifyMatch[];
}
