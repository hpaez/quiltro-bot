import {
  CommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
} from 'discord.js';
import justWatchBusinessLogic from '../business-logic/justwatch';

export const data = new SlashCommandBuilder()
  .setName('justwatch')
  .setDescription(
    // eslint-disable-next-line quotes
    "Search your movie or serie on JustWatch to find out which platform it's available",
  )
  .addStringOption(option =>
    option
      .setName('search')
      .setDescription('Write your movie or serie to search on JustWatch')
      .setRequired(true),
  );

/**
 * Executes the function to display information about a movie or serie from JustWatch in an embedded message.
 *
 * @param {CommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the execution is complete.
 */
export async function execute(interaction: CommandInteraction) {
  const searchMovie =
    interaction.options.get('search')?.value?.toString() ?? '';
  const { title, description, poster, website } = await justWatchBusinessLogic({
    searchMovie: searchMovie,
  });

  const movieEmbed = new EmbedBuilder()
    .setColor(0xfbc500)
    .setTitle(title)
    .setAuthor({
      name: 'JustWatch',
      iconURL:
        'https://www.justwatch.com/appassets/img/logo/JustWatch-logo-large.png',
      url: 'https://www.justwatch.com',
    })
    .setDescription(description)
    .setURL(website);

  if (poster) {
    movieEmbed.setImage(poster);
  }

  return interaction.editReply({ embeds: [movieEmbed] });
}
