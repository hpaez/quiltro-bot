import { getCommunityStore } from '../database';
import type { RsvpStatus } from '../database/types/community-store.types';
import { chileDateTimeToIso } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import type {
  EventReminder,
  EventRequest,
  EventSummary,
} from './types/community.types';
import type { ServerEvent } from '../database/types/community-store.types';

/** Events a server can have waiting. */
export const MAX_UPCOMING_EVENTS = 25;
/** Longest title of an event. */
export const MAX_EVENT_TITLE = 100;
/** Longest description of an event. */
export const MAX_EVENT_DESCRIPTION = 500;
/** Most people an event can be limited to. */
export const MAX_EVENT_CAPACITY = 1000;
/** How long before the start the people who come are reminded. */
export const EVENT_REMINDER_MS = 60 * 60_000;
const MIN_LEAD_MS = 60_000;
const MAX_LEAD_MS = 2 * 365 * 24 * 60 * 60_000;

/**
 * @param event - An event.
 * @returns The event with who said what.
 */
export function summarize(event: ServerEvent): EventSummary {
  const answers = getCommunityStore().rsvps(event.id);
  const by = (status: RsvpStatus): string[] =>
    answers.filter(answer => answer.status === status).map(a => a.userId);

  return { event, yes: by('yes'), maybe: by('maybe'), no: by('no') };
}

/**
 * Creates an event (the message of the event is made by the command, which then saves it with
 * {@link attachEventMessage}).
 *
 * @param request - What the user asked for.
 * @param now - Milliseconds since the epoch.
 * @returns The new event.
 * @throws {UserError} When the date is not understood or out of range, or something is too long.
 */
export function createServerEvent(
  request: EventRequest,
  now: number,
): EventSummary {
  const title = request.title.trim();
  if (!title) throw new UserError('✏️ El evento necesita un título.');
  if (title.length > MAX_EVENT_TITLE) {
    throw new UserError(
      `✏️ El título es muy largo: máximo ${MAX_EVENT_TITLE} caracteres.`,
    );
  }
  const trimmed = request.description?.trim();
  const description = trimmed === '' ? null : (trimmed ?? null);
  if (description && description.length > MAX_EVENT_DESCRIPTION) {
    throw new UserError(
      `✏️ La descripción es muy larga: máximo ${MAX_EVENT_DESCRIPTION} caracteres.`,
    );
  }
  if (
    request.capacity !== null &&
    (request.capacity < 1 || request.capacity > MAX_EVENT_CAPACITY)
  ) {
    throw new UserError(
      `👥 El cupo debe estar entre 1 y ${MAX_EVENT_CAPACITY} personas.`,
    );
  }

  const iso = chileDateTimeToIso(request.when);
  if (!iso) {
    throw new UserError(
      `📅 No entendí la fecha «${request.when}». Escríbela así: 25-12-2026 21:30 (hora de Chile).`,
    );
  }
  const startsAt = Date.parse(iso);
  if (startsAt < now + MIN_LEAD_MS) {
    throw new UserError(
      '📅 Esa fecha ya pasó (o es dentro de menos de un minuto).',
    );
  }
  if (startsAt > now + MAX_LEAD_MS) {
    throw new UserError('📅 No puedo agendar eventos a más de 2 años.');
  }

  const store = getCommunityStore();
  if (
    store.upcomingEvents(request.guildId, now).length >= MAX_UPCOMING_EVENTS
  ) {
    throw new UserError(
      `📭 Este servidor ya tiene ${MAX_UPCOMING_EVENTS} eventos pendientes. Cancela alguno primero.`,
    );
  }

  const id = store.createEvent({
    guildId: request.guildId,
    channelId: request.channelId,
    title,
    description,
    startsAt,
    capacity: request.capacity,
    creatorId: request.creatorId,
  });

  return summarize(requireEvent(id));
}

/**
 * Remembers which message shows an event, so it can be updated later.
 *
 * @param eventId - The event.
 * @param messageId - Its message.
 */
export function attachEventMessage(eventId: number, messageId: string): void {
  getCommunityStore().setEventMessage(eventId, messageId);
}

/**
 * @param id - An event.
 * @returns The event.
 * @throws {NotFoundError} When there is no such event.
 */
export function requireEvent(id: number): ServerEvent {
  const event = getCommunityStore().getEvent(id);
  if (!event) throw new NotFoundError(`🔍 No encontré el evento #${id}.`);

  return event;
}

/**
 * Records the answer of someone to an event.
 *
 * @param eventId - The event.
 * @param userId - Who answers.
 * @param status - What they answer.
 * @param now - Milliseconds since the epoch.
 * @returns The event after the answer.
 * @throws {UserError} When the event was cancelled, already started, or is full.
 */
export function answerEvent(
  eventId: number,
  userId: string,
  status: RsvpStatus,
  now: number,
): EventSummary {
  const event = requireEvent(eventId);
  if (event.cancelled) throw new UserError('🚫 Ese evento fue cancelado.');
  if (event.startsAt <= now) throw new UserError('⌛ Ese evento ya empezó.');

  const store = getCommunityStore();
  if (status === 'yes' && event.capacity !== null) {
    const others = summarize(event).yes.filter(id => id !== userId).length;
    if (others >= event.capacity) {
      throw new UserError(
        `😬 El evento está lleno (${event.capacity}/${event.capacity}). Puedes marcar «Tal vez».`,
      );
    }
  }
  store.setRsvp(eventId, userId, status);

  return summarize(event);
}

/**
 * Cancels an event.
 *
 * @param eventId - The event.
 * @param userId - Who asks.
 * @param canManage - Whether they manage the server.
 * @returns The cancelled event.
 * @throws {NotFoundError} When there is no such event, or it was cancelled already.
 * @throws {UserError} When it is not theirs and they do not manage the server.
 */
export function cancelServerEvent(
  eventId: number,
  userId: string,
  canManage: boolean,
): ServerEvent {
  const event = requireEvent(eventId);
  if (event.cancelled) {
    throw new NotFoundError('🔍 Ese evento ya estaba cancelado.');
  }
  if (event.creatorId !== userId && !canManage) {
    throw new UserError(
      '🔒 Solo quien creó el evento (o quien administra el servidor) puede cancelarlo.',
    );
  }

  getCommunityStore().cancelEvent(eventId);
  return { ...event, cancelled: true };
}

/**
 * @param guildId - The server.
 * @param now - Milliseconds since the epoch.
 * @returns Its events that have not started, the first one first.
 */
export const listUpcomingEvents = (
  guildId: string,
  now: number,
): EventSummary[] =>
  getCommunityStore()
    .upcomingEvents(guildId, now)
    .map(event => summarize(event));

/**
 * Finds the events that start within the hour and were not reminded yet, and marks them.
 *
 * @param now - Milliseconds since the epoch.
 * @returns Each event and who said they come.
 */
export function takeEventReminders(now: number): EventReminder[] {
  const store = getCommunityStore();

  return store.eventsToRemind(now, EVENT_REMINDER_MS).map(event => {
    store.markReminded(event.id);
    return { event, going: summarize(event).yes };
  });
}
