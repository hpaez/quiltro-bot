import { discordTimestamp } from '../helper/date';
import { UpstreamError } from '../helper/errors';
import { logger } from '../helper/logger';
import { formatNumber } from '../helper/price';
import { getTeletonGoal, getTeletonTotal } from '../integrations/teleton';
import type { TeletonEmbedData, TeletonGoalData } from './types/teleton.types';

const BAR_LENGTH = 15;
const PERCENT = 100;

/** Writes an amount of pesos (`$21.493.010.747`). */
const pesos = (amount: number): string => `$${formatNumber(amount, 0)}`;

/**
 * Draws a progress bar.
 *
 * @param percent - Progress from 0 to 100 (more is drawn as full).
 * @returns For example `███████░░░░░░░░`.
 */
function progressBar(percent: number): string {
  const filled = Math.min(
    BAR_LENGTH,
    Math.floor((percent / PERCENT) * BAR_LENGTH),
  );
  return '█'.repeat(filled) + '░'.repeat(BAR_LENGTH - filled);
}

/**
 * Tells how far the total is from the goal.
 *
 * @param total - Pesos raised so far.
 * @param goal - Pesos the campaign wants to pass.
 * @returns The progress, with the percentage rounded down as the event page does.
 */
function buildGoal(total: number, goal: number): TeletonGoalData {
  const percent = Math.floor((total / goal) * PERCENT);

  return {
    text: pesos(goal),
    percent,
    bar: progressBar(percent),
    remaining: total >= goal ? undefined : pesos(goal - total),
  };
}

/**
 * Looks for the goal of the campaign.
 *
 * @returns The goal, or `undefined` when it is unknown (the count is still worth showing).
 */
async function findGoal(): Promise<number | undefined> {
  try {
    return await getTeletonGoal();
  } catch (error) {
    if (!(error instanceof UpstreamError)) throw error;
    logger.warn('Teletón goal unavailable, showing the total only');
    return undefined;
  }
}

/**
 * Tells how much money the Teletón has raised so far and how close it is to the goal.
 *
 * @returns The amount, the goal progress (when known) and when Teletón updated it.
 * @throws {UpstreamError} When Teletón does not answer.
 */
export async function getTeleton(): Promise<TeletonEmbedData> {
  const [{ amount, updatedAt }, goal] = await Promise.all([
    getTeletonTotal(),
    findGoal(),
  ]);

  return {
    amount: pesos(amount),
    goal: goal === undefined ? undefined : buildGoal(amount, goal),
    // Without the official time, the moment this was read is the best there is.
    updatedAt: discordTimestamp(updatedAt ?? Date.now(), 'f'),
    updatedAgo:
      updatedAt === undefined ? undefined : discordTimestamp(updatedAt),
  };
}
