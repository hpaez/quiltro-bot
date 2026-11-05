import {
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
} from 'discord.js';
import steamBusinessLogic from '../business-logic/steam';

export const data = new SlashCommandBuilder()
  .setName('steam')
  .setDescription('Search a game or software on Steam to find out the price')
  .addStringOption(option =>
    option
      .setName('search')
      .setDescription('Write your game or software to search on Steam')
      .setRequired(true),
  );

/**
 * Executes the Steam command to search for a game or software on Steam and display its details in an embedded message.
 *
 * @param {ChatInputCommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the execution is complete.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const searchGame = interaction.options.get('search')?.value?.toString() ?? '';
  const {
    title,
    description,
    price,
    genres,
    developers,
    publishers,
    poster,
    website,
  } = await steamBusinessLogic({ name: searchGame });

  const gameEmbed = new EmbedBuilder()
    .setColor(0xbeee11)
    .setTitle(title)
    .setURL(website)
    .setAuthor({
      name: 'Steam',
      iconURL:
        'https://upload.wikimedia.org/wikipedia/commons/c/c1/Steam_Logo.png',
      url: 'https://store.steampowered.com/',
    })
    .setDescription(description)
    .addFields({ name: 'Genero', value: genres })
    .addFields({ name: 'Desarrollador', value: developers, inline: true })
    .addFields({ name: 'Distribuidor', value: publishers, inline: true })
    .addFields({ name: '\u200B', value: '\u200B' })
    .addFields({ name: 'Precio', value: price })
    .setImage(poster);

  return interaction.editReply({ embeds: [gameEmbed] });
}
