import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getMovieStreaming } from '../business-logic/justwatch';
import type { MovieEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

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

export async function execute(interaction: ChatInputCommandInteraction) {
  const movie = await getMovieStreaming(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildMovieEmbed(movie)] });
}
