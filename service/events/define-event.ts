import type { ClientEvents } from 'discord.js';

/** An event of the Discord client that the bot listens to. */
export interface BotEvent<K extends keyof ClientEvents = keyof ClientEvents> {
  name: K;
  /** Listen only the first time the event happens. */
  once?: boolean;
  execute: (...args: ClientEvents[K]) => unknown;
}

/** Any event of the client, whatever its name is. */
export type AnyBotEvent = {
  [K in keyof ClientEvents]: BotEvent<K>;
}[keyof ClientEvents];

/**
 * Checks the event against its name, so `execute` gets the right arguments.
 *
 * @param event - The event.
 * @returns The same event.
 */
export const defineEvent = <K extends keyof ClientEvents>(
  event: BotEvent<K>,
): BotEvent<K> => event;
