import {
  CommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
} from 'discord.js';
import steamBusinessLogic from '../business-logic/steam';

export const data = new SlashCommandBuilder()
  .setName('steam')
  .setDescription('Search a game or software on Steam to find out the price')
  .addStringOption(option =>
    option
      .setName('Game Name')
      .setDescription('Write your game or software to search on Steam')
      .setRequired(true),
  );

export async function execute(interaction: CommandInteraction) {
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
  } = await steamBusinessLogic(searchGame);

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

  return interaction.reply({ embeds: [gameEmbed] });
}
