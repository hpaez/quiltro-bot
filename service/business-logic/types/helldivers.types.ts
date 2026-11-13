/** Data of the helldivers embeds, ready to show. */
import type { StationActionState } from '../../integrations/types/helldivers.types';

/** One Major Order of the `/helldivers` embed, every value already formatted as text. */
export interface MajorOrderEmbedData {
  /** Name of the order (`ORDEN SUPREMA`). */
  title: string;
  /** Story text of the order; empty when there is none. */
  briefing: string;
  /** One line per objective, with its progress. */
  objectives: string;
  /** Reward (`45 medallas`), when the order gives one. */
  reward?: string;
  /** When the order ends, as a Discord timestamp that counts down. */
  expires: string;
  /** Whether every objective is done. */
  isComplete: boolean;
}

/** What the `/helldivers` embed shows about the galactic war. */
export interface HelldiversEmbedData {
  /** Active Major Orders; empty between orders. */
  orders: MajorOrderEmbedData[];
  /** Helldivers playing right now, formatted. */
  players: string;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One front of the `/helldivers campaigns` embed, every value already formatted as text. */
export interface FrontEmbedData {
  /** Name of the planet. */
  name: string;
  /** Name of the sector. */
  sector: string;
  /** Enemy with its icon (`🐛 Terminidos`). */
  enemy: string;
  /** Progress bar and percent for a liberation, or the deadline for a defense. */
  progress: string;
  /** Helldivers fighting there, formatted. */
  players: string;
}

/** What the `/helldivers campaigns` embed shows about the fronts. */
export interface HelldiversFrontsEmbedData {
  /** The busiest fronts first (the top of the ranking); empty when nothing is being fought. */
  fronts: FrontEmbedData[];
  /** Helldivers in combat in the whole galaxy, formatted. */
  players: string;
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One action of the Democracy Space Station. */
export interface StationActionEmbedData {
  /** Name of the action. */
  name: string;
  /** What it does, shortened if it is very long. */
  description: string;
  /** Where the action is in its cycle. */
  state: StationActionState;
  /** When the current state ends, as a Discord timestamp (the effect, or the cooldown). */
  endsAt?: string;
}

/** What the `/helldivers station` embed shows about the Democracy Space Station. */
export interface HelldiversStationEmbedData {
  /** Planet the station is over (`Merak (Sector)`), when known. */
  planet?: string;
  /** When the vote for the next planet ends, as a Discord timestamp. */
  electionEnds?: string;
  /** Actions of the station; empty when the API reports none. */
  actions: StationActionEmbedData[];
  /** Banner image of the game, when it could be fetched. */
  image?: string;
}

/** One objective of a Major Order, written as a line. */
export interface TaskLine {
  /** The line, with its progress (`✅ Controlar FORI PRIME`). */
  line: string;
  /** Whether the objective is done. */
  isDone: boolean;
}
