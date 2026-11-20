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
import { t } from '../../i18n/i18n';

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

    execute: async (interaction: ChatInputCommandInteraction) => {
      const context = buildMusicContext(interaction);
      const name = interaction.options.getSubcommand();
      const subcommand = subcommands.find(action => action.name === name);
      if (!subcommand) {
        throw new UserError(
          t({
            id: 'music.unknownAction',
            params: { action: name, command: commandName },
          }),
        );
      }

      const reply = await interaction.editReply(
        await subcommand.run(context, interaction),
      );
      await refreshPanel(context.guildId);
      return reply;
    },
  };
}
