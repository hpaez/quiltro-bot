import { Client, Events, GatewayIntentBits } from 'discord.js';
import { deployCommands } from './deploy-commands';
import { handleInteraction } from './handle-interaction';
import { config } from './helper/config';
import { startHealthHeartbeat } from './helper/health';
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

  // Lets the Docker healthcheck know the bot is connected.
  startHealthHeartbeat(readyClient);

  // Keeps the slash commands up to date (they are global, so they also reach new servers).
  void deployCommands([...readyClient.guilds.cache.keys()]);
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
