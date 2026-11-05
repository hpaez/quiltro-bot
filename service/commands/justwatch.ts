import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getMovieStreaming } from '../business-logic/justwatch';
import type { MovieEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

/** Definition of the `/justwatch` slash command. */
export const data = new SlashCommandBuilder()
  .setName('justwatch')
  .setDescription(
    "Search your movie or serie on JustWatch to find out which platform it's available",
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Write your movie or serie to search on JustWatch')
      .setRequired(true),
  );

/**
 * Builds the embed that tells where a movie or series can be watched.
 *
 * @param movie - The title and its platforms, from the business logic.
 * @returns The embed ready to be sent.
 */
function buildMovieEmbed({
  title,
  description,
  poster,
  website,
}: MovieEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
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
    embed.setImage(poster);
  }

  return embed;
}

/**
 * Looks up a movie or series on JustWatch and shows where to watch it.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const movie = await getMovieStreaming(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildMovieEmbed(movie)] });
}
