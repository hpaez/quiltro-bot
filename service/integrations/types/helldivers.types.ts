/** Where an action of the Democracy Space Station is in its cycle. */
export enum StationActionState {
  Preparing = 'preparing',
  Active = 'active',
  Cooldown = 'cooldown',
}

/** What kind of fight a front is. */
export enum FrontKind {
  Liberation = 'liberation',
  Defense = 'defense',
}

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
  reward: HelldiversReward | null;
  /** When the order ends (ISO date). */
  expiration: string;
}

/** Main reward of a Major Order. */
export interface HelldiversReward {
  /** Kind of reward (1 is medals). */
  type: number;
  /** How much of it. */
  amount: number;
}

/** A defense in progress on a planet. */
export interface HelldiversPlanetEvent {
  /** Faction that attacks. */
  faction: string;
  /** When the defense ends (ISO date). */
  endTime: string;
}

/** Live numbers of a planet. */
export interface HelldiversPlanetStatistics {
  /** Helldivers on the planet right now. */
  playerCount?: number;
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
  /** Defense in progress (the enemy attacks a planet that is ours); `null` otherwise. */
  event?: HelldiversPlanetEvent | null;
  /** Live numbers of the planet. */
  statistics?: HelldiversPlanetStatistics;
}

/** `GET /api/v1/campaigns` returns a list of these (the fronts being fought). */
export interface HelldiversCampaign {
  /** Planet where the front is. */
  planet: HelldiversPlanet;
}

/** An action of the Democracy Space Station, as the API describes it. */
export interface HelldiversTacticalAction {
  /** Name of the action. */
  name?: string | null;
  /** Short text about what it does. */
  description?: string | null;
  /** Longer text about what it does in the war. */
  strategicDescription?: string | null;
  /** 1 = being prepared, 2 = active, 3 = cooling down. */
  status?: number;
  /** When the current status ends (ISO date): the effect, or the cooldown. */
  statusExpire?: string | null;
}

/** `GET /api/v2/space-stations` returns a list of these (the Democracy Space Station). */
export interface HelldiversSpaceStation {
  /** Planet the station is over. */
  planet?: HelldiversPlanet | null;
  /** When the vote for the next planet ends (ISO date). */
  electionEnd?: string | null;
  /** Actions the station can take or is taking. */
  tacticalActions?: HelldiversTacticalAction[];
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

/** A front of the galactic war, in our own shape. */
export interface Front {
  /** Name of the planet. */
  name: string;
  /** Name of the sector. */
  sector: string;
  /** Faction the Helldivers fight there (`Terminids`...). */
  enemy: string;
  /** What kind of fight it is. */
  kind: FrontKind;
  /** Percent already liberated (0-100); meaningful only for a liberation. */
  liberated: number;
  /** When the defense ends, in milliseconds since epoch; only for a defense. */
  defenseEndsAt?: number;
  /** Helldivers fighting there right now. */
  players: number;
}

/** Planet the Democracy Space Station is over, in our own shape. */
export interface StationPlanet {
  /** Name of the planet. */
  name: string;
  /** Name of the sector. */
  sector: string;
}

/** An action of the Democracy Space Station, in our own shape. */
export interface StationAction {
  /** Name of the action. */
  name: string;
  /** What it does. */
  description: string;
  /** Where the action is in its cycle. */
  state: StationActionState;
  /** When the current state ends, in milliseconds since epoch (the effect, or the cooldown). */
  endsAt?: number;
}

/** What the Democracy Space Station is doing, in our own shape. */
export interface SpaceStation {
  /** Planet the station is over, when known. */
  planet?: StationPlanet;
  /** When the vote for the next planet ends, in milliseconds since epoch. */
  electionEndsAt?: number;
  /** Actions of the station. */
  actions: StationAction[];
}
