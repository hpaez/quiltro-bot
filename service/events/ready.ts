import { Events } from 'discord.js';
import { deployCommands } from '../deploy-commands';
import { startHealthHeartbeat } from '../helper/health';
import { logger } from '../helper/logger';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.ClientReady,
  once: true,
  execute: readyClient => {
    logger.info('Discord bot is ready! 🤖');
    logger.info(`${readyClient.user.tag} has logged in!`);

    // Lets the Docker healthcheck know the bot is connected.
    startHealthHeartbeat(readyClient);

    // Keeps the slash commands up to date (they are global, so they also reach new servers).
    void deployCommands([...readyClient.guilds.cache.keys()]);
  },
});
