import { getGuildConfig, getModerationStore } from '../database';
import type { ModCase } from '../database/types/moderation-store.types';
import { parseSpan } from '../helper/duration';
import { UserError } from '../helper/errors';
import type { ActionPeople } from './types/moderation.types';

const LOG_CHANNEL_KEY = 'mod.log_channel';
const MIN_TIMEOUT_MS = 60_000;
/** Discord does not allow a timeout longer than 28 days. */
const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60_000;
/** Longest reason of a sanction. */
export const MAX_REASON = 300;
/** Cases shown in a history. */
export const HISTORY_SHOWN = 10;

/** How each action is called. */
export const ACTION_NAMES: Record<string, string> = {
  warn: '⚠️ Advertencia',
  timeout: '🔇 Aislamiento',
  untimeout: '🔊 Fin del aislamiento',
  kick: '👢 Expulsión',
  ban: '🔨 Baneo',
  purge: '🧹 Limpieza',
};

/**
 * Checks that an action on a member makes sense and that the roles allow it.
 *
 * @param people - Who does it, to whom, and how high their roles are.
 * @returns What is wrong, or `undefined` when it can be done.
 */
export function actionProblem(people: ActionPeople): string | undefined {
  if (people.targetId === people.actorId) {
    return '🙃 No puedes hacerte eso a ti mismo.';
  }
  if (people.targetId === people.botId) {
    return '🤖 No voy a hacerme eso a mí misma.';
  }
  if (people.targetId === people.ownerId) {
    return '👑 No se puede sancionar al dueño del servidor.';
  }
  // Somebody who is not in the server has no roles to compare.
  if (people.targetPosition === undefined) return undefined;

  if (
    people.actorId !== people.ownerId &&
    people.targetPosition >= people.actorPosition
  ) {
    return '🔒 Su rol más alto es igual o superior al tuyo.';
  }
  if (people.targetPosition >= people.botPosition) {
    return '🔒 Su rol más alto es igual o superior al mío: sube mi rol para poder sancionarlo.';
  }

  return undefined;
}

/**
 * @param text - How long, written like `30m`, `2h` or `1d`.
 * @returns The time in milliseconds.
 * @throws {UserError} When it is not understood or Discord would not accept it.
 */
export function parseTimeoutSpan(text: string): number {
  const span = parseSpan(text);
  if (span === undefined) {
    throw new UserError(
      `⏱️ No entendí «${text}». Escríbelo así: 30m, 2h, 1d o 1d12h.`,
    );
  }
  if (span < MIN_TIMEOUT_MS || span > MAX_TIMEOUT_MS) {
    throw new UserError('⏱️ El aislamiento va de 1 minuto a 28 días.');
  }

  return span;
}

/**
 * @param reason - What the moderator wrote, if anything.
 * @returns The reason cleaned, or `undefined` when there is none.
 * @throws {UserError} When it is too long.
 */
export function cleanReason(
  reason: string | null | undefined,
): string | undefined {
  const text = reason?.trim();
  if (!text) return undefined;
  if (text.length > MAX_REASON) {
    throw new UserError(
      `✏️ La razón es muy larga: máximo ${MAX_REASON} caracteres.`,
    );
  }

  return text;
}

/**
 * Writes an action in the history of the server.
 *
 * @param entry - Who, to whom, what and why.
 * @returns The case, as saved.
 */
export function recordCase(entry: {
  guildId: string;
  userId: string;
  moderatorId: string;
  action: string;
  reason: string | undefined;
}): ModCase {
  const store = getModerationStore();
  const id = store.addCase(entry);
  const saved = store
    .casesOf(entry.guildId, entry.userId)
    .find(c => c.id === id);
  if (!saved) throw new Error(`The case ${id} was not saved`);

  return saved;
}

/**
 * @param guildId - The server.
 * @param userId - The member.
 * @returns The history of the member (the last ones, newest first) and how many cases there are.
 */
export function historyOf(
  guildId: string,
  userId: string,
): { cases: ModCase[]; total: number; warnings: number } {
  const all = getModerationStore().casesOf(guildId, userId);

  return {
    cases: all.slice(0, HISTORY_SHOWN),
    total: all.length,
    warnings: all.filter(entry => entry.action === 'warn').length,
  };
}

/**
 * @param guildId - The server.
 * @returns The channel where the actions are written, if the server chose one.
 */
export const getLogChannel = (guildId: string): string | undefined =>
  getGuildConfig().get(guildId, LOG_CHANNEL_KEY);

/**
 * Chooses (or clears) the channel where the actions are written.
 *
 * @param guildId - The server.
 * @param channelId - The channel, or `null` to stop writing them.
 */
export function setLogChannel(guildId: string, channelId: string | null): void {
  if (channelId === null) getGuildConfig().remove(guildId, LOG_CHANNEL_KEY);
  else getGuildConfig().set(guildId, LOG_CHANNEL_KEY, channelId);
}
