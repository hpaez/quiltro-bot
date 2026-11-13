import type { ClientEvents } from 'discord.js';

/** An event of the Discord client that the bot listens to. */
export interface BotEvent<K extends keyof ClientEvents = keyof ClientEvents> {
  /** Name of the Discord event to listen to. */
  name: K;
  /** Listen only the first time the event happens. */
  once?: boolean;
  /** What to do each time the event happens. */
  execute: (...args: ClientEvents[K]) => unknown;
}

/** Any event of the client, whatever its name is. */
export type AnyBotEvent = {
  [K in keyof ClientEvents]: BotEvent<K>;
}[keyof ClientEvents];
