import {
  getFronts,
  getGalacticWar,
  getSpaceStation,
} from '../integrations/helldivers';
import type {
  Front,
  MajorOrder,
  MajorOrderTask,
  WarPlanet,
} from '../integrations/types/helldivers.types';
import type {
  FrontEmbedData,
  HelldiversEmbedData,
  HelldiversFrontsEmbedData,
  HelldiversStationEmbedData,
  MajorOrderEmbedData,
} from './types/helldivers.types';
import { getSteamBanner } from './steam-banner';
import { discordTimestamp } from '../helper/date';
import type { TaskLine } from './types/helldivers.types';
import { FrontKind } from '../integrations/types/helldivers.types';
import { formatNumber } from '../helper/price';
import { getCatalog, t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/types/i18n.types';

const ValueType = { Faction: 1, Goal: 3, Planet: 12 } as const;

const TaskType = {
  Eradicate: 3,
  Liberate: 11,
  Defend: 12,
  Control: 13,
} as const;

const PLANET_VERBS: Record<number, MessageKey> = {
  [TaskType.Liberate]: 'helldivers.verbs.liberate',
  [TaskType.Defend]: 'helldivers.verbs.defend',
  [TaskType.Control]: 'helldivers.verbs.control',
};

const MEDALS_REWARD = 1;
const MAX_FRONTS = 5;
const MAX_ACTION_LENGTH = 300;
const BAR_LENGTH = 10;
const HELLDIVERS_STEAM_APP_ID = '553850';
const MAX_FIELD_LENGTH = 1024;
const MAX_BRIEFING_LENGTH = 400;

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
): TaskLine {
  const goal = valueOf(task, ValueType.Goal) ?? 0;
  const isDone = goal > 0 && task.progress >= goal;
  const mark = isDone ? '✅' : '⬜';
  const progress = `${formatNumber(task.progress, 0)} / ${formatNumber(goal, 0)}`;

  if (task.type === TaskType.Eradicate) {
    const factions: Readonly<Record<string, string>> =
      getCatalog().helldivers.factions;
    const faction =
      factions[String(valueOf(task, ValueType.Faction) ?? 0)] ??
      t({ id: 'helldivers.enemies' });
    const text = t({
      id: 'helldivers.eradicate',
      params: { goal: formatNumber(goal, 0), faction },
    });
    return {
      line: isDone ? `${mark} ${text}` : `${mark} ${text} (${progress})`,
      isDone,
    };
  }

  const verb = PLANET_VERBS[task.type];
  const planet = planets.get(valueOf(task, ValueType.Planet) ?? -1);

  if (verb && planet) {
    const status =
      !isDone && planet.owner !== 'Humans'
        ? ` ${t({ id: 'helldivers.liberated', params: { percent: planet.liberated } })}`
        : '';
    return {
      line: `${mark} ${t({ id: verb })} ${planet.name} (${planet.sector})${status}`,
      isDone,
    };
  }

  return {
    line: `${mark} ${t({ id: 'helldivers.specialObjective', params: { progress } })}`,
    isDone,
  };
}

/**
 * Formats the reward of a Major Order.
 *
 * @param order - The Major Order.
 * @returns The reward text, or `undefined` when the order gives none.
 */
function formatReward(order: MajorOrder): string | undefined {
  if (order.rewardAmount === undefined) {
    return undefined;
  }

  const amount = formatNumber(order.rewardAmount, 0);
  return t({
    id:
      order.rewardType === MEDALS_REWARD
        ? 'helldivers.medals'
        : 'helldivers.specialReward',
    params: { amount },
  });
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
        .slice(0, MAX_FIELD_LENGTH) || t({ id: 'helldivers.noObjectives' }),
    reward: formatReward(order),
    expires: discordTimestamp(order.expiresAt),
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
    players: formatNumber(war.playerCount, 0),
    image,
  };
}

/**
 * Draws a progress bar of colored squares: blue for what the Helldivers have
 * liberated, black for what is left.
 *
 * @param percent - Progress, 0 to 100.
 * @returns The bar, e.g. `🟦🟦🟦⬛⬛⬛⬛⬛⬛⬛`.
 */
function toBar(percent: number): string {
  const filled = Math.round((percent / 100) * BAR_LENGTH);
  return '🟦'.repeat(filled) + '⬛'.repeat(BAR_LENGTH - filled);
}

/**
 * Formats a front for the embed.
 *
 * @param front - The front.
 * @returns The front ready to show.
 */
function toFrontEmbedData(front: Front): FrontEmbedData {
  const progress =
    front.kind === FrontKind.Defense && front.defenseEndsAt
      ? t({
          id: 'helldivers.defense',
          params: { time: discordTimestamp(front.defenseEndsAt) },
        })
      : `${toBar(front.liberated)} **${front.liberated}%**`;

  const enemies: Readonly<Record<string, string>> =
    getCatalog().helldivers.enemyLabels;

  return {
    name: front.name,
    sector: front.sector,
    enemy: enemies[front.enemy] ?? front.enemy,
    progress,
    players: formatNumber(front.players, 0),
  };
}

/**
 * Gets the busiest fronts of the war and how many Helldivers are in combat.
 * Throws an UpstreamError when the community API cannot be reached.
 *
 * @returns The top fronts formatted for the embed.
 */
export async function getHelldiversFronts(): Promise<HelldiversFrontsEmbedData> {
  const [fronts, war, image] = await Promise.all([
    getFronts(),
    getGalacticWar(),
    getSteamBanner(HELLDIVERS_STEAM_APP_ID),
  ]);
  const busiest = fronts.toSorted((a, b) => b.players - a.players);

  return {
    fronts: busiest.slice(0, MAX_FRONTS).map(toFrontEmbedData),
    players: formatNumber(war.playerCount, 0),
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
      ? discordTimestamp(station.electionEndsAt)
      : undefined,
    actions: (station?.actions ?? []).map(action => ({
      name: action.name,
      description: truncate(action.description, MAX_ACTION_LENGTH),
      state: action.state,
      endsAt: action.endsAt ? discordTimestamp(action.endsAt) : undefined,
    })),
    image,
  };
}
