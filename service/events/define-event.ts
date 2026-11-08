import type { ClientEvents } from 'discord.js';
import type { BotEvent } from './types/event.types';

/**
 * Checks the event against its name, so `execute` gets the right arguments.
 *
 * @param event - The event.
 * @returns The same event.
 */
export const defineEvent = <K extends keyof ClientEvents>(
  event: BotEvent<K>,
): BotEvent<K> => event;
