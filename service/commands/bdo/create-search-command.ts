import { SlashCommandBuilder } from 'discord.js';
import { getBdoPlayer } from '../../business-logic/black-desert-online';
import { orNothing } from '../../helper/optional';
import type { SearchMethod } from '../../integrations/bdo/types';
import type { Command } from '..';
import { getSearchTerm, SEARCH_OPTION } from '../options';
import { getClassEmoji } from './class-emoji';
import { buildPlayerEmbed, buildProfileRow } from './player-embed';

/** Longest we wait for the class emoji; the card goes without it after that. */
const CLASS_EMOJI_TIMEOUT_MS = 8000;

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
      const classEmoji = player.classIcon
        ? await orNothing(
            getClassEmoji(interaction.client, player.classIcon),
            CLASS_EMOJI_TIMEOUT_MS,
          )
        : undefined;

      return interaction.editReply({
        embeds: [buildPlayerEmbed(player, classEmoji)],
        components: [buildProfileRow(player)],
      });
    },
  };
}
