/** One of the best Mythic+ runs of a character. */
export interface RaiderIoRun {
  /** Name of the dungeon. */
  dungeon: string;
  /** Short name of the dungeon (`DON`). */
  shortName?: string;
  /** Keystone level. */
  level: number;
  /** Levels the key went up; 0 means it was not timed. */
  upgrades: number;
  /** How long it took, in milliseconds. */
  clearTimeMs?: number;
}

/** Progress of a character in one raid. */
export interface RaiderIoRaid {
  /** Slug of the raid (`the-venomous-abyss`). */
  slug: string;
  /** Progress as Raider.IO writes it (`8/8 M`). */
  summary: string;
  /** How many bosses the raid has. */
  totalBosses: number;
  /** Expansion of the raid. */
  expansionId?: number;
}

/** What Raider.IO knows about a character. */
export interface RaiderIoProfile {
  /** Mythic+ score of the current season. */
  score?: number;
  /** Color Raider.IO gives to that score (`#fe7e16`). */
  scoreColor?: string;
  /** Page of the character in Raider.IO. */
  profileUrl?: string;
  /** Best runs of the season, the best first. */
  bestRuns: RaiderIoRun[];
  /** Progress in every raid of the expansion. */
  raids: RaiderIoRaid[];
}

/** A raid as Raider.IO describes it. */
export interface RaiderIoRaidInfo {
  /** Name of the raid. */
  name: string;
  /** When the raid stops being current in the US, as an ISO date. */
  endsAt?: string;
}
