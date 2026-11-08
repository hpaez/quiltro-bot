import { deployAllCommands } from './deploy-commands';
import { logger } from './helper/logger';

// `npm run deploy`: registers the commands without starting the bot.
deployAllCommands().catch((error: unknown) => {
  logger.error('Could not list guilds', error);
  process.exitCode = 1;
});
