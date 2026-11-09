import { getGuildConfig, getModerationStore } from '../database';
import type { Ticket } from '../database/types/moderation-store.types';
import { NotFoundError, UserError } from '../helper/errors';

const STAFF_KEY = 'ticket.staff_role';
const CATEGORY_KEY = 'ticket.category';
const MAX_NAME = 90;

/** How a server runs its tickets. */
export interface TicketSettings {
  /** Role that sees and closes every ticket. */
  staffRoleId: string | undefined;
  /** Category where the channels are created. */
  categoryId: string | undefined;
}

/**
 * @param guildId - The server.
 * @returns How the server runs its tickets.
 */
export function getTicketSettings(guildId: string): TicketSettings {
  const saved = getGuildConfig().all(guildId);

  return { staffRoleId: saved[STAFF_KEY], categoryId: saved[CATEGORY_KEY] };
}

/**
 * Saves how a server runs its tickets.
 *
 * @param guildId - The server.
 * @param settings - The staff role and, optionally, the category (`null` clears it).
 */
export function saveTicketSettings(
  guildId: string,
  settings: { staffRoleId: string; categoryId?: string | null },
): void {
  const store = getGuildConfig();
  store.set(guildId, STAFF_KEY, settings.staffRoleId);
  if (settings.categoryId === null) store.remove(guildId, CATEGORY_KEY);
  else if (settings.categoryId) {
    store.set(guildId, CATEGORY_KEY, settings.categoryId);
  }
}

/**
 * Makes a name that Discord accepts for the channel of a ticket.
 *
 * @param username - Name of who opens it.
 * @returns For example `ticket-ana`.
 */
export function ticketChannelName(username: string): string {
  const slug = username
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `ticket-${slug || 'usuario'}`.slice(0, MAX_NAME);
}

/**
 * @param guildId - The server.
 * @param userId - A member.
 * @returns The ticket they have open, if any.
 */
export const findOpenTicket = (
  guildId: string,
  userId: string,
): Ticket | undefined => getModerationStore().openTicketOf(guildId, userId);

/**
 * Remembers a ticket that was just opened.
 *
 * @param guildId - The server.
 * @param channelId - The channel of the ticket.
 * @param userId - Who opened it.
 * @returns The number of the ticket.
 */
export const recordTicket = (
  guildId: string,
  channelId: string,
  userId: string,
): number => getModerationStore().createTicket(guildId, channelId, userId);

/**
 * Closes the ticket of a channel, if the person is allowed to.
 *
 * @param channelId - The channel.
 * @param who - Who asks, and whether they belong to the staff.
 * @returns The ticket that was closed.
 * @throws {NotFoundError} When the channel is not an open ticket.
 * @throws {UserError} When the person is neither who opened it nor staff.
 */
export function closeTicketOf(
  channelId: string,
  who: { userId: string; isStaff: boolean },
): Ticket {
  const store = getModerationStore();
  const ticket = store.ticketByChannel(channelId);
  if (ticket?.status !== 'open') {
    throw new NotFoundError('🔍 Este canal no es un ticket abierto.');
  }
  if (!who.isStaff && ticket.userId !== who.userId) {
    throw new UserError(
      '🔒 Solo quien abrió el ticket o el staff pueden cerrarlo.',
    );
  }

  store.closeTicket(channelId);
  return ticket;
}

/**
 * Forgets a ticket whose channel no longer exists, so its owner can open another.
 *
 * @param channelId - The channel that disappeared.
 */
export function dropMissingTicket(channelId: string): void {
  getModerationStore().closeTicket(channelId);
}
