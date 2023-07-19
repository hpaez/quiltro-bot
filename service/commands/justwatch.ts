import { CommandInteraction, SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import justWatchBusinessLogic from '../business-logic/justwatch';

export const data = new SlashCommandBuilder()
  .setName('justwatch')
  .setDescription('Search your movie on justwatch to find out which platform it\'s available')
  .addStringOption((option) =>
    option
      .setName('movie')
      .setDescription('Write your movie to search on justwatch')
      .setRequired(true)
  );

export async function execute(interaction: CommandInteraction) {
  const searchMovie = interaction.options.get('movie')?.value?.toString() ?? '';
  const { title, description, poster, website } = await justWatchBusinessLogic(searchMovie);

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
