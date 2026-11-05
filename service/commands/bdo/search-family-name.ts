import { ChatInputCommandInteraction, SlashCommandBuilder } from 'discord.js';
import bdoBusinessLogic from '../../business-logic/black-desert-online';
import { MethodSearch } from '../../integrations/black-desert-online.types';
import { buildPlayerEmbed } from './player-embed';

export const data = new SlashCommandBuilder()
  .setName('search-family-name')
  .setDescription(
    'Search a player on Black Desert Online SA with the family name',
  )
  .addStringOption(option =>
    option
      .setName('search')
      .setDescription(
        'Write your family name to search on Black Desert Online SA',
      )
      .setRequired(true),
  );

/**
 * Executes the function to search for a player on Black Desert Online SA with the family name.
 *
 * @param {ChatInputCommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the execution is complete.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const searchFamilyName =
    interaction.options.get('search')?.value?.toString() ?? '';
  const player = await bdoBusinessLogic({
    playerName: searchFamilyName,
    methodSearch: MethodSearch.FAMILY_NAME,
  });

  return interaction.editReply({ embeds: [buildPlayerEmbed(player)] });
}
