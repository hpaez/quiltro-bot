import type {
  ChatInputCommandInteraction,
  InteractionEditReplyOptions,
} from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getSearchTerm, SEARCH_OPTION } from './options';

/** What makes one search command different from the others. */
interface SearchCommandSpec {
  /** Name of the slash command. */
  name: string;
  description: string;
  /** Help text of the `search` option, with an example. */
  hint: string;
  /** Looks the text up and builds the reply (embeds and, if any, buttons). */
  reply: (term: string) => Promise<InteractionEditReplyOptions>;
}

/**
 * Defines a slash command that takes one text, looks it up and answers with an embed.
 * Most commands are exactly that, so they only say what is different.
 *
 * @param spec - Name, texts and the function that builds the reply.
 * @returns The `data` and `execute` that `commands/index.ts` expects from a command.
 */
export function defineSearchCommand({
  name,
  description,
  hint,
  reply,
}: SearchCommandSpec) {
  return {
    data: new SlashCommandBuilder()
      .setName(name)
      .setDescription(description)
      .addStringOption(option =>
        option.setName(SEARCH_OPTION).setDescription(hint).setRequired(true),
      ),

    // The reply is already deferred by the dispatcher (see handle-interaction.ts).
    execute: async (interaction: ChatInputCommandInteraction) =>
      interaction.editReply(await reply(getSearchTerm(interaction))),
  };
}
