import {
  CommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
} from 'discord.js';
import bdoBusinessLogic from '../../business-logic/black-desert-online';
import { MethodSearch } from '../../integrations/black-desert-online.types';

export const data = new SlashCommandBuilder()
  .setName('search-character-name')
  .setDescription('Search a player on Black Desert Online SA with the character name')
  .addStringOption(option =>
    option
      .setName('search')
      .setDescription('Write your character name to search on Black Desert Online SA')
      .setRequired(true),
  );

/**
 * Executes the function to search for a player on Black Desert Online SA with the family name.
 *
 * @param {CommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the execution is complete.
 */
export async function execute(interaction: CommandInteraction) {
  const searchFamilyName = interaction.options.get('search')?.value?.toString() ?? '';
  const {
    description,
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    poster,
    website,
  } = await bdoBusinessLogic({
    playerName: searchFamilyName,
    methodSearch: MethodSearch.CHARACTER_NAME,
  });

  const playerEmbed = new EmbedBuilder()
    .setColor(0xbeee11)
    .setTitle(familyName)
    .setURL(website)
    .setAuthor({
      name: 'Black Desert Online SA',
      iconURL:
        'https://upload.wikimedia.org/wikipedia/commons/c/c1/Steam_Logo.png',
      url: 'https://www.sa.playblackdesertonline.com/',
    })
    .setDescription(description)
    .addFields({ name: 'Nombre', value: characterName, inline: true })
    .addFields({ name: 'Clase', value: className, inline: true })
    .addFields({ name: '\u200B', value: '\u200B' })
    .addFields({ name: 'Level', value: characterLevel, inline: true })
    .addFields({ name: 'Guild', value: guildName })
    .setImage(poster);

  return interaction.reply({ embeds: [playerEmbed] });
}
