import { Events } from 'discord.js';
import { forgetLeftGuilds } from '../business-logic/guild-data';
import { watchPlayers } from '../commands/shared/music-panel';
import { deployCommands } from '../deploy-commands';
import { startJobs } from '../jobs';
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

    startHealthHeartbeat(readyClient);

    watchPlayers(readyClient);
    void initLavalink(readyClient.user);

    startJobs(readyClient);

    const guildIds = [...readyClient.guilds.cache.keys()];
    forgetLeftGuilds(guildIds);
    void deployCommands(guildIds);
  },
});
