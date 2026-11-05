import type { RESTGetAPICurrentUserGuildsResult } from 'discord.js';
import { REST, Routes } from 'discord.js';
import { commandList } from './commands';
import { config } from './helper/config';
import { logger } from './helper/logger';

const commandsData = commandList.map(command => command.data.toJSON());

const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);

/**
 * Registers (overwrites) the slash commands of one guild.
 *
 * @param guildId - The guild that receives the commands.
 * @returns Resolves when the guild has been updated (errors are logged, not thrown).
 */
export async function deployCommands(guildId: string): Promise<void> {
  try {
    await rest.put(
      Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, guildId),
      { body: commandsData },
    );
    logger.info(`Commands deployed in guild ${guildId}`);
  } catch (error) {
    logger.error(`Could not deploy commands in guild ${guildId}`, error);
  }
}

/**
 * Registers the slash commands in every guild given.
 *
 * @param guildIds - Guild ids to update.
 * @returns Resolves when all guilds have been processed.
 */
export async function deployCommandsToGuilds(
  guildIds: readonly string[],
): Promise<void> {
  for (const guildId of guildIds) {
    // Sequential on purpose: keeps us far from Discord's rate limits.
    // eslint-disable-next-line no-await-in-loop
    await deployCommands(guildId);
  }
}

/**
 * Registers the slash commands in every guild the bot belongs to.
 *
 * @returns Resolves when all guilds have been processed.
 * @throws When Discord cannot list the guilds.
 */
export async function deployCommandsToAllGuilds(): Promise<void> {
  const guilds = (await rest.get(
    Routes.userGuilds(),
  )) as RESTGetAPICurrentUserGuildsResult;

  await deployCommandsToGuilds(guilds.map(guild => guild.id));
}
