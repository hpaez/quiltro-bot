import type { Client } from 'discord.js';
import { logger } from '../helper/logger';
import { eventModules } from './events.generated';

/**
 * Makes the client listen to every event of the `events/` folder. A handler
 * that fails is logged and never takes the bot down.
 *
 * @param client - The Discord client.
 */
export function registerEvents(client: Client): void {
  for (const event of eventModules) {
    const listener = (...args: unknown[]): void => {
      Promise.resolve()
        .then(() =>
          (event.execute as (...values: unknown[]) => unknown)(...args),
        )
        .catch((error: unknown) => {
          logger.error(`Event "${event.name}" failed`, error);
        });
    };

    if (event.once) {
      client.once(event.name, listener);
    } else {
      client.on(event.name, listener);
    }
  }
}
