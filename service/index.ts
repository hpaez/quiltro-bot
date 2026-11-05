import { Client, Events, GatewayIntentBits } from 'discord.js';
import { deployCommands, deployCommandsToGuilds } from './deploy-commands';
import { handleInteraction } from './handle-interaction';
import { config } from './helper/config';
import { logger } from './helper/logger';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
  ],
});

client.once(Events.ClientReady, readyClient => {
  logger.info('Discord bot is ready! 🤖');
  logger.info(`${readyClient.user.tag} has logged in!`);

  // Keeps the slash commands up to date in the guilds the bot already joined.
  void deployCommandsToGuilds([...readyClient.guilds.cache.keys()]);
});

client.on(Events.GuildCreate, guild => {
  void deployCommands(guild.id);
});

client.on(Events.InteractionCreate, interaction => {
  void handleInteraction(interaction);
});

// Last safety net: a forgotten `await` must never take the whole bot down.
process.on('unhandledRejection', reason => {
  logger.error('Unhandled promise rejection', reason);
});

client.login(config.DISCORD_TOKEN).catch((error: unknown) => {
  logger.error('Could not log in to Discord', error);
  process.exitCode = 1;
});
