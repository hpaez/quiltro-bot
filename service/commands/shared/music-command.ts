import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ApplicationIntegrationType,
  InteractionContextType,
  SlashCommandBuilder,
} from 'discord.js';
import { UserError } from '../../helper/errors';
import type { MusicSubcommand } from '../types/music.types';
import { buildMusicContext } from './music-context';
import { refreshPanel } from './music-panel';

export type { MusicSubcommand } from '../types/music.types';

/**
 * Builds `/music` from its actions, so every music command shows up together in Discord.
 * It works only inside a server where the bot was added (a user install or a DM cannot
 * join a voice channel) and every action starts from who asks and where.
 *
 * @param subcommands - The actions: name, texts, options and the function that does the work.
 * @returns The `data` and `execute` that `commands/index.ts` expects from a command.
 */
export function defineMusicCommand(
  subcommands: MusicSubcommand[],
  {
    name: commandName = 'music',
    description = 'Play music in your voice channel',
  } = {},
) {
  const data = new SlashCommandBuilder()
    .setName(commandName)
    .setDescription(description)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall);

  for (const { name, description, options } of subcommands) {
    data.addSubcommand(builder => {
      builder.setName(name).setDescription(description);
      return options ? options(builder) : builder;
    });
  }

  return {
    data,

    // The reply is already deferred by the dispatcher (see handle-interaction.ts).
    execute: async (interaction: ChatInputCommandInteraction) => {
      const context = buildMusicContext(interaction);
      const name = interaction.options.getSubcommand();
      const subcommand = subcommands.find(action => action.name === name);
      if (!subcommand) {
        throw new UserError(
          `🤔 No conozco la acción «${name}» de /${commandName}.`,
        );
      }

      const reply = await interaction.editReply(
        await subcommand.run(context, interaction),
      );
      // The player on screen shows the new volume, pause or queue right away.
      await refreshPanel(context.guildId);
      return reply;
    },
  };
}
