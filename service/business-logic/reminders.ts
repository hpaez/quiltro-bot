import { getCommunityStore } from '../database';
import type { Reminder } from '../database/types/community-store.types';
import { parseSpan } from '../helper/duration';
import { NotFoundError, UserError } from '../helper/errors';
import { logger } from '../helper/logger';
import type { CreatedReminder } from './types/community.types';

/** Reminders each person can have waiting. */
export const MAX_REMINDERS = 25;
/** The jobs look for due reminders about every half minute, so less than a minute makes no sense. */
export const MIN_REMINDER_MS = 60_000;
/** A reminder further than this away is more likely a typo than a plan. */
export const MAX_REMINDER_MS = 365 * 24 * 60 * 60_000;
/** Longest text of a reminder. */
export const MAX_REMINDER_TEXT = 300;

/**
 * Sets a reminder.
 *
 * @param request - Who asks, where, in how much time, and what to remind.
 * @returns The reminder.
 * @throws {UserError} When the time is not understood or out of range, the text is empty or long, or the user has too many.
 */
export function createReminder(request: {
  userId: string;
  channelId: string | null;
  span: string;
  text: string;
  now: number;
}): CreatedReminder {
  const delay = parseSpan(request.span);
  if (delay === undefined) {
    throw new UserError(
      `⏰ No entendí «${request.span}». Escribe el plazo así: 30m, 2h, 1d o 1d12h.`,
    );
  }
  if (delay < MIN_REMINDER_MS) {
    throw new UserError('⏰ El plazo mínimo es de 1 minuto.');
  }
  if (delay > MAX_REMINDER_MS) {
    throw new UserError('⏰ El plazo máximo es de 1 año.');
  }

  const text = request.text.trim();
  if (!text) throw new UserError('✏️ Dime qué quieres que te recuerde.');
  if (text.length > MAX_REMINDER_TEXT) {
    throw new UserError(
      `✏️ El recordatorio es muy largo: máximo ${MAX_REMINDER_TEXT} caracteres.`,
    );
  }

  const store = getCommunityStore();
  if (store.remindersOf(request.userId).length >= MAX_REMINDERS) {
    throw new UserError(
      `📭 Ya tienes ${MAX_REMINDERS} recordatorios pendientes. Cancela alguno con /remind cancel.`,
    );
  }

  const dueAt = request.now + delay;
  const id = store.addReminder({
    userId: request.userId,
    channelId: request.channelId,
    text,
    dueAt,
  });

  return { id, dueAt };
}

/**
 * @param userId - The user.
 * @returns Their reminders, the next one first.
 */
export const listReminders = (userId: string): Reminder[] =>
  [...getCommunityStore().remindersOf(userId)].sort(
    (a, b) => a.dueAt - b.dueAt,
  );

/**
 * Cancels a reminder of a user.
 *
 * @param userId - The user.
 * @param id - The reminder.
 * @throws {NotFoundError} When they have no such reminder.
 */
export function cancelReminder(userId: string, id: number): void {
  if (!getCommunityStore().removeReminder(id, userId)) {
    throw new NotFoundError(
      `🔍 No encontré el recordatorio #${id} entre los tuyos.`,
    );
  }
}

/**
 * Delivers the reminders whose time has come. A reminder is removed even when it could not be
 * delivered (the user closed their messages, the channel is gone): trying forever would only
 * fill the log.
 *
 * @param now - Milliseconds since the epoch.
 * @param deliver - Sends one reminder.
 * @returns How many were due.
 */
export async function deliverDueReminders(
  now: number,
  deliver: (reminder: Reminder) => Promise<void>,
): Promise<number> {
  const store = getCommunityStore();
  const due = store.dueReminders(now);

  await Promise.all(
    due.map(async reminder => {
      try {
        await deliver(reminder);
      } catch (error) {
        logger.warn(`Could not deliver reminder #${reminder.id}`, error);
      } finally {
        store.removeReminder(reminder.id);
      }
    }),
  );

  return due.length;
}
