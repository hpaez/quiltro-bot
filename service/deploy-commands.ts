import { REST, Routes } from 'discord.js';
import { config } from './helper/config';
import { commandList } from './commands';
import { logger } from './helper/logger';

const commandsData = commandList.map(command => command.data.toJSON());

const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);

type DeployCommandsProps = {
  guildId: string;
};

/**
 * Registers (overwrites) the slash commands of one guild.
 *
 * @param {object} args
 * @param {string} args.guildId - The guild that receives the commands.
 * @return {Promise<void>} Resolves when the guild has been updated (errors are logged, not thrown).
 */
export async function deployCommands({ guildId }: DeployCommandsProps) {
  try {
    await rest.put(
      Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, guildId),
      {
        body: commandsData,
      },
    );
    logger.info(`Commands deployed in guild ${guildId}`);
  } catch (error) {
    logger.error(`Could not deploy commands in guild ${guildId}`, error);
  }
}

/**
 * Registers the slash commands in every guild the bot is in.
 *
 * @param {string[]} guildIds - Guild ids to update.
 * @return {Promise<void>} Resolves when all guilds have been processed.
 */
export async function deployCommandsToGuilds(guildIds: string[]) {
  for (const guildId of guildIds) {
    // Sequential on purpose: keeps us far from Discord's rate limits.
    // eslint-disable-next-line no-await-in-loop
    await deployCommands({ guildId });
  }
}

// `npm run deploy`: registers the commands without starting the bot.
if (require.main === module) {
  rest
    .get(Routes.userGuilds())
    .then(guilds =>
      deployCommandsToGuilds(
        (guilds as { id: string }[]).map(guild => guild.id),
      ),
    )
    .catch(error => {
      logger.error('Could not list guilds', error);
      process.exitCode = 1;
    });
}
