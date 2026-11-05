/*
 * Payloads of the Helldivers community API (api.helldivers2.dev). Only the fields
 * Jarvis reads are typed, with the names the API uses. `GalacticWar` is our own shape.
 */

/** One objective of a Major Order, as the API sends it (numeric codes). */
export interface HelldiversTask {
  /** Kind of objective (3 = eradicate, 13 = control a planet...). */
  type: number;
  /** Values of the objective; `valueTypes[i]` tells what `values[i]` means. */
  values: number[];
  /** Meaning of each value (1 = faction, 3 = goal, 12 = planet index...). */
  valueTypes: number[];
}

/** `GET /api/v1/assignments` returns a list of these (the Major Orders). */
export interface HelldiversAssignment {
  /** Id of the order. */
  id: number;
  /** Progress of each task, in the same order as `tasks`. */
  progress: number[];
  /** Name of the order, in the requested language. */
  title: string | null;
  /** Story text of the order, in the requested language. */
  briefing: string | null;
  /** Objectives of the order. */
  tasks: HelldiversTask[];
  /** Main reward; `null` when the order gives none. */
  reward: { type: number; amount: number } | null;
  /** When the order ends (ISO date). */
  expiration: string;
}

/** `GET /api/v1/planets` returns a list of these. */
export interface HelldiversPlanet {
  /** Planet number, used by the objectives. */
  index: number;
  /** Name of the planet. */
  name: string;
  /** Name of the sector. */
  sector: string;
  /** Faction that holds it (`Humans`, `Terminids`, `Automaton`, `Illuminate`). */
  currentOwner: string;
  /** Liberation health left; it goes down while the Helldivers liberate. */
  health: number;
  /** Health of the planet at full strength. */
  maxHealth: number;
}

/** `GET /api/v1/war` */
export interface HelldiversWar {
  /** Global statistics. */
  statistics: {
    /** Helldivers playing right now. */
    playerCount: number;
  };
}

/** An objective of a Major Order together with its progress. */
export interface MajorOrderTask extends HelldiversTask {
  /** Progress of this objective (same unit as its goal). */
  progress: number;
}

/** A Major Order, in our own shape. */
export interface MajorOrder {
  /** Name of the order (`ORDEN SUPREMA`). */
  title: string;
  /** Story text of the order; empty when there is none. */
  briefing: string;
  /** Objectives with their progress. */
  tasks: MajorOrderTask[];
  /** Reward type code, when the order gives one. */
  rewardType?: number;
  /** Reward amount, when the order gives one. */
  rewardAmount?: number;
  /** When the order ends, in milliseconds since epoch. */
  expiresAt: number;
}

/** A planet of the galactic war, in our own shape. */
export interface WarPlanet {
  /** Name of the planet. */
  name: string;
  /** Name of the sector. */
  sector: string;
  /** Faction that holds it. */
  owner: string;
  /** Percent already liberated (0-100); 100 when no one is fighting for it. */
  liberated: number;
}

/** What the community API says about the galactic war right now. */
export interface GalacticWar {
  /** Active Major Orders (usually one or two, none between orders). */
  orders: MajorOrder[];
  /** Planets by their index. */
  planets: Map<number, WarPlanet>;
  /** Helldivers playing right now. */
  playerCount: number;
}
