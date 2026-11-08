import { Events } from 'discord.js';
import { watchPlayers } from '../commands/shared/music-panel';
import { deployCommands } from '../deploy-commands';
import { startHealthHeartbeat } from '../helper/health';
import { logger } from '../helper/logger';
import { initLavalink } from '../integrations/lavalink';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.ClientReady,
  once: true,
  execute: readyClient => {
    logger.info('Discord bot is ready! 🤖');
    logger.info(`${readyClient.user.tag} has logged in!`);

    // Lets the Docker healthcheck know the bot is connected.
    startHealthHeartbeat(readyClient);

    // Connects to the music server (does nothing when music is not configured).
    watchPlayers(readyClient);
    void initLavalink(readyClient.user);

    // Keeps the slash commands up to date (they are global, so they also reach new servers).
    void deployCommands([...readyClient.guilds.cache.keys()]);
  },
});
