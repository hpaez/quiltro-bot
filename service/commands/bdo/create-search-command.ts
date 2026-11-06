import { SlashCommandBuilder } from 'discord.js';
import { getBdoPlayer } from '../../business-logic/black-desert-online';
import type { SearchMethod } from '../../integrations/bdo/types';
import type { Command } from '..';
import { getSearchTerm, SEARCH_OPTION } from '../options';
import { buildPlayerEmbed, buildProfileRow } from './player-embed';

/** Texts and search method that make one Black Desert Online search command. */
interface BdoSearchCommandConfig {
  /** Slash command name, as users type it. */
  name: string;
  /** Description of the command shown by Discord. */
  description: string;
  /** Description of the `search` option shown by Discord. */
  optionDescription: string;
  /** How the site is asked to search (by family or character name). */
  method: SearchMethod;
}

/**
 * Creates one of the Black Desert Online player search commands.
 * They only differ in their text and in how the site is asked to search.
 *
 * @param config - Command name and texts, and the search method.
 * @returns The command (`data` + `execute`).
 */
export function createBdoSearchCommand({
  name,
  description,
  optionDescription,
  method,
}: BdoSearchCommandConfig): Command {
  const data = new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .addStringOption(option =>
      option
        .setName(SEARCH_OPTION)
        .setDescription(optionDescription)
        .setRequired(true),
    );

  return {
    data,
    execute: async interaction => {
      const player = await getBdoPlayer(getSearchTerm(interaction), method);

      return interaction.editReply({
        embeds: [buildPlayerEmbed(player)],
        components: [buildProfileRow(player)],
      });
    },
  };
}
