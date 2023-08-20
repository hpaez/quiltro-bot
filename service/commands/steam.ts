import { CommandInteraction, SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import steamBusinessLogic from '../business-logic/steam';

export const data = new SlashCommandBuilder()
  .setName('steam')
  .setDescription('Search your game on Steam')
  .addStringOption((option) =>
    option
      .setName('game')
      .setDescription('Write your game to search on Steam')
      .setRequired(true)
  );

export async function execute(interaction: CommandInteraction) {
  const searchMovie = interaction.options.get('movie')?.value?.toString() ?? '';
  const { title, description, poster, website } = await steamBusinessLogic(searchMovie);

  const movieEmbed = new EmbedBuilder()
    .setTitle(title)
    .setAuthor(
      {
        name: 'JustWatch',
        iconURL: 'https://www.justwatch.com/appassets/img/logo/JustWatch-logo-large.png',
        url: 'https://www.justwatch.com',
      }
    )
    .setDescription(description)
    .setImage(poster)
    .setURL(website);

  return interaction.reply({ embeds: [movieEmbed] });
}
