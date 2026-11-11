import { deployAllCommands } from './deploy-commands';
import { logger } from './helper/logger';

deployAllCommands().catch((error: unknown) => {
  logger.error('Could not list guilds', error);
  process.exitCode = 1;
});
