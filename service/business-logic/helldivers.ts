import { cached } from '../helper/cache';
import { getGalacticWar } from '../integrations/helldivers';
import { getGame } from '../integrations/steam';
import type {
  MajorOrder,
  MajorOrderTask,
  WarPlanet,
} from '../integrations/helldivers/types';
import type { HelldiversEmbedData, MajorOrderEmbedData } from './embed.types';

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

const MEDALS_REWARD = 1;
const HELLDIVERS_STEAM_APP_ID = '553850';
const BANNER_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_FIELD_LENGTH = 1024;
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
    briefing: order.briefing,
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
 * Gets the banner of the game from its Steam page. It is only decoration, so
 * any failure just means the embed goes without it.
 *
 * @returns The banner URL, or `undefined` when it could not be fetched.
 */
async function getBannerImage(): Promise<string | undefined> {
  try {
    const game = await cached('helldivers-banner', BANNER_TTL_MS, () =>
      getGame(HELLDIVERS_STEAM_APP_ID),
    );
    return game.headerImage || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Gets the Major Orders of the galactic war and how they are going.
 * Throws an UpstreamError when the community API cannot be reached.
 *
 * @returns The orders and the player count, formatted for the embeds.
 */
export async function getHelldiversStatus(): Promise<HelldiversEmbedData> {
  const [war, image] = await Promise.all([getGalacticWar(), getBannerImage()]);

  return {
    orders: war.orders.map(order => toOrderEmbedData(order, war.planets)),
    players: numberFormat.format(war.playerCount),
    image,
  };
}
