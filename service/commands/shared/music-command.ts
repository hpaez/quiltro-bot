import type {
  ChatInputCommandInteraction,
  InteractionEditReplyOptions,
  SlashCommandOptionsOnlyBuilder,
} from 'discord.js';
import {
  ApplicationIntegrationType,
  InteractionContextType,
  SlashCommandBuilder,
} from 'discord.js';
import type { MusicContext } from '../../business-logic/types/music.types';
import { buildMusicContext } from './music-context';

/** What makes one music command different from the others. */
interface MusicCommandSpec {
  /** Name of the slash command. */
  name: string;
  description: string;
  /** Adds the options of the command, if it has any. */
  options?: (
    builder: SlashCommandBuilder,
  ) => SlashCommandBuilder | SlashCommandOptionsOnlyBuilder;
  /** Does the work and says what to answer. */
  run: (
    context: MusicContext,
    interaction: ChatInputCommandInteraction,
  ) => Promise<InteractionEditReplyOptions | string>;
}

/**
 * Defines a music command. They all work only inside a server where the bot was added (a user
 * install or a DM cannot join a voice channel) and they all start from who asks and where.
 *
 * @param spec - Name, texts, options and the function that does the work.
 * @returns The `data` and `execute` that `commands/index.ts` expects from a command.
 */
export function defineMusicCommand({
  name,
  description,
  options,
  run,
}: MusicCommandSpec) {
  const base = new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall);

  return {
    data: options ? options(base) : base,

    // The reply is already deferred by the dispatcher (see handle-interaction.ts).
    execute: async (interaction: ChatInputCommandInteraction) =>
      interaction.editReply(
        await run(buildMusicContext(interaction), interaction),
      ),
  };
}
