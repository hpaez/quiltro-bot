import { Client } from 'discord.js';
import { config } from './helper/config';
import { deployCommands, deployCommandsToGuilds } from './deploy-commands';
import { handleInteraction } from './handle-interaction';
import { logger } from './helper/logger';

export const client = new Client({
  intents: ['Guilds', 'GuildMessages', 'DirectMessages'],
});

client.once('ready', async () => {
  logger.info('Discord bot is ready! 🤖');
  logger.info(`${client.user?.tag} has logged in!`);

  // Keeps the slash commands up to date in the guilds the bot already joined.
  await deployCommandsToGuilds([...client.guilds.cache.keys()]);
});

client.on('guildCreate', async guild => {
  await deployCommands({ guildId: guild.id });
});

client.on('interactionCreate', handleInteraction);

// Last safety net: a forgotten `await` must never take the whole bot down.
process.on('unhandledRejection', reason => {
  logger.error('Unhandled promise rejection', reason);
});

client.login(config.DISCORD_TOKEN);
