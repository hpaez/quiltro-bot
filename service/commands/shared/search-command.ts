import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import type { SearchCommandSpec } from '../types/search-command.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

/**
 * Defines a slash command that takes one text, looks it up and answers with an embed.
 * Most commands are exactly that, so they only say what is different.
 *
 * @param spec - Name, texts, the function that builds the reply and, if any, the suggestions.
 * @returns The `data`, `execute` and `autocomplete` that `commands/index.ts` expects from a command.
 */
export function defineSearchCommand({
  name,
  description,
  hint,
  reply,
  autocomplete,
}: SearchCommandSpec) {
  return {
    data: new SlashCommandBuilder()
      .setName(name)
      .setDescription(description)
      .addStringOption(option =>
        option
          .setName(SEARCH_OPTION)
          .setDescription(hint)
          .setRequired(true)
          .setAutocomplete(autocomplete !== undefined),
      ),

    execute: async (interaction: ChatInputCommandInteraction) =>
      interaction.editReply(await reply(getSearchTerm(interaction))),

    autocomplete,
  };
}
