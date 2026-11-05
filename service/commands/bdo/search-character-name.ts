import { ChatInputCommandInteraction, SlashCommandBuilder } from 'discord.js';
import bdoBusinessLogic from '../../business-logic/black-desert-online';
import { MethodSearch } from '../../integrations/black-desert-online.types';
import { buildPlayerEmbed } from './player-embed';

export const data = new SlashCommandBuilder()
  .setName('search-character-name')
  .setDescription(
    'Search a player on Black Desert Online SA with the character name',
  )
  .addStringOption(option =>
    option
      .setName('search')
      .setDescription(
        'Write your character name to search on Black Desert Online SA',
      )
      .setRequired(true),
  );

/**
 * Executes the function to search for a player on Black Desert Online SA with the character name.
 *
 * @param {ChatInputCommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the execution is complete.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const searchCharacterName =
    interaction.options.get('search')?.value?.toString() ?? '';
  const player = await bdoBusinessLogic({
    playerName: searchCharacterName,
    methodSearch: MethodSearch.CHARACTER_NAME,
  });

  return interaction.editReply({ embeds: [buildPlayerEmbed(player)] });
}
