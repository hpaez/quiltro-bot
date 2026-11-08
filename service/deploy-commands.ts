import type {
  RESTGetAPIApplicationGuildCommandsResult,
  RESTGetAPICurrentUserGuildsResult,
} from 'discord.js';
import {
  ApplicationIntegrationType,
  InteractionContextType,
  REST,
  Routes,
} from 'discord.js';
import { commandList } from './commands';
import { config } from './helper/config';
import { logger } from './helper/logger';

/**
 * Unless a command says otherwise (the music commands only work inside a server), it is
 * available in servers, in the DM with the bot and in any other chat, and it can be added to
 * a server or installed by a single user.
 */
const commandsData = commandList.map(command => {
  const data = command.data.toJSON();

  return {
    ...data,
    /* eslint-disable camelcase */
    integration_types: data.integration_types ?? [
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall,
    ],
    /* eslint-enable camelcase */
    contexts: data.contexts ?? [
      InteractionContextType.Guild,
      InteractionContextType.BotDM,
      InteractionContextType.PrivateChannel,
    ],
  };
});

const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);

/**
 * Removes the commands a guild still has from the time they were registered per server.
 * Left there, they would show up twice next to the global ones.
 *
 * @param guildId - The guild to clean.
 * @returns Resolves when the guild has been cleaned (errors are logged, not thrown).
 */
async function removeGuildCommands(guildId: string): Promise<void> {
  const route = Routes.applicationGuildCommands(
    config.DISCORD_CLIENT_ID,
    guildId,
  );

  try {
    const stale = (await rest.get(
      route,
    )) as RESTGetAPIApplicationGuildCommandsResult;
    if (stale.length === 0) return;

    await rest.put(route, { body: [] });
    logger.info(`Removed ${stale.length} old commands from guild ${guildId}`);
  } catch (error) {
    logger.error(`Could not clean the commands of guild ${guildId}`, error);
  }
}

/**
 * Registers (overwrites) the global slash commands and cleans the old per-server ones.
 *
 * @param guildIds - Guilds the bot belongs to, to clean their old commands.
 * @returns Resolves when everything has been processed (errors are logged, not thrown).
 */
export async function deployCommands(
  guildIds: readonly string[],
): Promise<void> {
  try {
    await rest.put(Routes.applicationCommands(config.DISCORD_CLIENT_ID), {
      body: commandsData,
    });
    logger.info(`Registered ${commandsData.length} global commands`);
  } catch (error) {
    logger.error('Could not register the global commands', error);
    return;
  }

  for (const guildId of guildIds) {
    // Sequential on purpose: keeps us far from Discord's rate limits.
    // eslint-disable-next-line no-await-in-loop
    await removeGuildCommands(guildId);
  }
}

/**
 * Registers the commands and cleans every guild the bot belongs to (`npm run deploy`).
 *
 * @returns Resolves when all guilds have been processed.
 * @throws When Discord cannot list the guilds.
 */
export async function deployAllCommands(): Promise<void> {
  const guilds = (await rest.get(
    Routes.userGuilds(),
  )) as RESTGetAPICurrentUserGuildsResult;

  await deployCommands(guilds.map(guild => guild.id));
}
