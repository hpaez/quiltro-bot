import {
  getDispatches,
  getFronts,
  getGalacticWar,
  getSpaceStation,
} from '../integrations/helldivers';
import type {
  Front,
  MajorOrder,
  MajorOrderTask,
  WarPlanet,
} from '../integrations/helldivers/types';
import type {
  FrontEmbedData,
  HelldiversDispatchesEmbedData,
  HelldiversEmbedData,
  HelldiversFrontsEmbedData,
  HelldiversStationEmbedData,
  MajorOrderEmbedData,
} from './embed.types';
import { getSteamBanner } from './steam-banner';

/** Meaning of the entries of `valueTypes`. */
const ValueType = { Faction: 1, Goal: 3, Planet: 12 } as const;

/** Kinds of objectives we know how to describe. */
const TaskType = {
  Eradicate: 3,
  Liberate: 11,
  Defend: 12,
  Control: 13,
} as const;

const FACTIONS: Record<number, string> = {
  1: 'humanos',
  2: 'terminidos',
  3: 'autómatas',
  4: 'iluminados',
};

const PLANET_VERBS: Record<number, string> = {
  [TaskType.Liberate]: 'Liberar',
  [TaskType.Defend]: 'Defender',
  [TaskType.Control]: 'Controlar',
};

/** Names of the factions as the API sends them (the enemy of a front). */
const ENEMY_LABELS: Record<string, string> = {
  Terminids: '🐛 Terminidos',
  Automaton: '🤖 Autómatas',
  Illuminate: '👁️ Iluminados',
  Humans: '🌍 Super Tierra',
};

const MEDALS_REWARD = 1;
const MAX_FRONTS = 8;
const MAX_DISPATCHES = 5;
const MAX_DISPATCH_LENGTH = 500;
const MAX_ACTION_LENGTH = 300;
const BAR_LENGTH = 10;
const HELLDIVERS_STEAM_APP_ID = '553850';
const MAX_FIELD_LENGTH = 1024;
const MAX_BRIEFING_LENGTH = 400;
const numberFormat = new Intl.NumberFormat('es-CL');

/**
 * Finds the value of an objective by what it means.
 *
 * @param task - The objective.
 * @param valueType - What the value means (see `ValueType`).
 * @returns The value, or `undefined` when the objective has none of that kind.
 */
function valueOf(task: MajorOrderTask, valueType: number): number | undefined {
  const index = task.valueTypes.indexOf(valueType);
  return index === -1 ? undefined : task.values[index];
}

/**
 * Describes an objective in one line, with a mark that tells if it is done.
 *
 * @param task - The objective with its progress.
 * @param planets - Planets by their index.
 * @returns The line, e.g. `✅ Controlar FORI PRIME`.
 */
function describeTask(
  task: MajorOrderTask,
  planets: Map<number, WarPlanet>,
): { line: string; isDone: boolean } {
  const goal = valueOf(task, ValueType.Goal) ?? 0;
  const isDone = goal > 0 && task.progress >= goal;
  const mark = isDone ? '✅' : '⬜';
  const progress = `${numberFormat.format(task.progress)} / ${numberFormat.format(goal)}`;

  if (task.type === TaskType.Eradicate) {
    const faction =
      FACTIONS[valueOf(task, ValueType.Faction) ?? 0] ?? 'enemigos';
    const text = `Eliminar ${numberFormat.format(goal)} ${faction}`;
    return {
      line: isDone ? `${mark} ${text}` : `${mark} ${text} (${progress})`,
      isDone,
    };
  }

  const verb = PLANET_VERBS[task.type];
  const planet = planets.get(valueOf(task, ValueType.Planet) ?? -1);

  if (verb && planet) {
    // A planet held by the enemy shows how far the liberation is.
    const status =
      !isDone && planet.owner !== 'Humans'
        ? ` (${planet.liberated}% liberado)`
        : '';
    return {
      line: `${mark} ${verb} ${planet.name} (${planet.sector})${status}`,
      isDone,
    };
  }

  return { line: `${mark} Objetivo especial (${progress})`, isDone };
}

/**
 * Formats the reward of a Major Order.
 *
 * @param order - The Major Order.
 * @returns The reward text, or `undefined` when the order gives none.
 */
function formatReward(order: MajorOrder): string | undefined {
  if (order.rewardAmount === undefined) return undefined;

  const amount = numberFormat.format(order.rewardAmount);
  return order.rewardType === MEDALS_REWARD
    ? `${amount} medallas`
    : `${amount} (recompensa especial)`;
}

/**
 * Cuts a text to a maximum length, ending with an ellipsis when it was cut.
 *
 * @param text - The text.
 * @param max - Longest length allowed.
 * @returns The text, shortened if needed.
 */
function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * Formats a Major Order for the embed.
 *
 * @param order - The Major Order.
 * @param planets - Planets by their index.
 * @returns The order ready to show.
 */
function toOrderEmbedData(
  order: MajorOrder,
  planets: Map<number, WarPlanet>,
): MajorOrderEmbedData {
  const tasks = order.tasks.map(task => describeTask(task, planets));

  return {
    title: order.title,
    briefing: truncate(order.briefing, MAX_BRIEFING_LENGTH),
    objectives:
      tasks
        .map(task => task.line)
        .join('\n')
        .slice(0, MAX_FIELD_LENGTH) || 'Sin objetivos',
    reward: formatReward(order),
    expires: `<t:${Math.floor(order.expiresAt / 1000)}:R>`,
    isComplete: tasks.length > 0 && tasks.every(task => task.isDone),
  };
}

/**
 * Gets the Major Orders of the galactic war and how they are going.
 * Throws an UpstreamError when the community API cannot be reached.
 *
 * @returns The orders and the player count, formatted for the embeds.
 */
export async function getHelldiversStatus(): Promise<HelldiversEmbedData> {
  const [war, image] = await Promise.all([
    getGalacticWar(),
    getSteamBanner(HELLDIVERS_STEAM_APP_ID),
  ]);

  return {
    orders: war.orders.map(order => toOrderEmbedData(order, war.planets)),
    players: numberFormat.format(war.playerCount),
    image,
  };
}

/**
 * Formats a Discord timestamp.
 *
 * @param milliseconds - Moment, in milliseconds since epoch.
 * @param style - Discord style (`R` = relative).
 * @returns The text Discord renders as a date.
 */
const toTimestamp = (milliseconds: number, style = 'R'): string =>
  `<t:${Math.floor(milliseconds / 1000)}:${style}>`;

/**
 * Draws a progress bar.
 *
 * @param percent - Progress, 0 to 100.
 * @returns The bar, e.g. `▰▰▰▱▱▱▱▱▱▱`.
 */
function toBar(percent: number): string {
  const filled = Math.round((percent / 100) * BAR_LENGTH);
  return '▰'.repeat(filled) + '▱'.repeat(BAR_LENGTH - filled);
}

/**
 * Formats a front for the embed.
 *
 * @param front - The front.
 * @returns The front ready to show.
 */
function toFrontEmbedData(front: Front): FrontEmbedData {
  const progress =
    front.kind === 'defense' && front.defenseEndsAt
      ? `🛡️ Defensa · termina ${toTimestamp(front.defenseEndsAt)}`
      : `${toBar(front.liberated)} ${front.liberated}%`;

  return {
    name: front.name,
    sector: front.sector,
    enemy: ENEMY_LABELS[front.enemy] ?? front.enemy,
    progress,
    players: numberFormat.format(front.players),
  };
}

/**
 * Gets the fronts of the war, the busiest first.
 * Throws an UpstreamError when the community API cannot be reached.
 *
 * @returns The fronts formatted for the embed.
 */
export async function getHelldiversFronts(): Promise<HelldiversFrontsEmbedData> {
  const [fronts, image] = await Promise.all([
    getFronts(),
    getSteamBanner(HELLDIVERS_STEAM_APP_ID),
  ]);
  const busiest = fronts.toSorted((a, b) => b.players - a.players);

  return {
    fronts: busiest.slice(0, MAX_FRONTS).map(toFrontEmbedData),
    hidden: Math.max(0, busiest.length - MAX_FRONTS),
    image,
  };
}

/**
 * Gets the latest messages of High Command.
 * Throws an UpstreamError when the community API cannot be reached.
 *
 * @returns The messages formatted for the embed.
 */
export async function getHelldiversDispatches(): Promise<HelldiversDispatchesEmbedData> {
  const [dispatches, image] = await Promise.all([
    getDispatches(),
    getSteamBanner(HELLDIVERS_STEAM_APP_ID),
  ]);

  return {
    dispatches: dispatches.slice(0, MAX_DISPATCHES).map(dispatch => ({
      message: truncate(dispatch.message, MAX_DISPATCH_LENGTH),
      published: toTimestamp(dispatch.publishedAt),
    })),
    image,
  };
}

/**
 * Gets what the Democracy Space Station is doing.
 * Throws an UpstreamError when the community API cannot be reached.
 *
 * @returns The station formatted for the embed (without actions when there is none).
 */
export async function getHelldiversStation(): Promise<HelldiversStationEmbedData> {
  const [station, image] = await Promise.all([
    getSpaceStation(),
    getSteamBanner(HELLDIVERS_STEAM_APP_ID),
  ]);

  return {
    planet: station?.planet
      ? `${station.planet.name} (${station.planet.sector})`
      : undefined,
    electionEnds: station?.electionEndsAt
      ? toTimestamp(station.electionEndsAt)
      : undefined,
    actions: (station?.actions ?? []).map(action => ({
      name: action.name,
      description: truncate(action.description, MAX_ACTION_LENGTH),
      endsAt: action.endsAt ? toTimestamp(action.endsAt) : undefined,
    })),
    image,
  };
}
