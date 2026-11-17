import { Client, GatewayIntentBits } from 'discord.js';
import { closeDatabase, initDatabase } from './database';
import { registerEvents } from './events';
import { config } from './helper/config';
import { logger } from './helper/logger';
import { setupLavalink } from './integrations/lavalink';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildVoiceStates,
  ],
  // No message of the bot pings anyone unless it says so: replies repeat what users typed.
  allowedMentions: { parse: [] },
});

setupLavalink(client);

try {
  initDatabase();
} catch (error) {
  logger.error('Could not open the database', error);
  process.exit(1);
}

registerEvents(client);

process.on('unhandledRejection', reason => {
  logger.error('Unhandled promise rejection', reason);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    logger.info(`${signal} received, shutting down`);
    void client.destroy();
    closeDatabase();
    process.exit(0);
  });
}

client.login(config.DISCORD_TOKEN).catch((error: unknown) => {
  logger.error('Could not log in to Discord', error);
  process.exitCode = 1;
});
