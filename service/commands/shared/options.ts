import type { ChatInputCommandInteraction } from 'discord.js';

export const SEARCH_OPTION = 'search';

/**
 * Reads the text the user typed in the `search` option (required by every search command).
 *
 * @param interaction - The command interaction.
 * @returns The text to search.
 */
export const getSearchTerm = (
  interaction: ChatInputCommandInteraction,
): string => interaction.options.getString(SEARCH_OPTION, true);
