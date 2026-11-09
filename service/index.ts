import { Client, GatewayIntentBits } from 'discord.js';
import { closeDatabase, initDatabase } from './database';
import { registerEvents } from './events';
import { config } from './helper/config';
import { logger } from './helper/logger';
import { setupLavalink } from './integrations/lavalink';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    // Who is in which voice channel: needed by the music commands.
    GatewayIntentBits.GuildVoiceStates,
    // Privileged: only asked for when the owner enabled it in the Developer Portal and in .env.
    ...(config.GUILD_MEMBERS_INTENT ? [GatewayIntentBits.GuildMembers] : []),
  ],
});

// The music commands need Lavalink; without LAVALINK_PASSWORD the rest of the bot works as always.
setupLavalink(client);

try {
  initDatabase();
} catch (error) {
  // Without its database the bot cannot work: stop, so the deploy notices.
  logger.error('Could not open the database', error);
  process.exit(1);
}

// Every file of events/ (ready, interaction-create...) listens to its Discord event.
registerEvents(client);

// Last safety net: a forgotten `await` must never take the whole bot down.
process.on('unhandledRejection', reason => {
  logger.error('Unhandled promise rejection', reason);
});

// Docker sends SIGTERM when it stops the container: leave Discord and the database cleanly.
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
