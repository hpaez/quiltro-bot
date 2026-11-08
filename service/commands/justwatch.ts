import { EmbedBuilder } from 'discord.js';
import { getMovieStreaming } from '../business-logic/justwatch';
import type { MovieEmbedData } from '../business-logic/types/justwatch.types';
import { buildLinkRow } from './shared/link-row';
import { defineSearchCommand } from './shared/search-command';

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

/** The `/justwatch` slash command: where to watch a movie or series in Chile. */
export const { data, execute } = defineSearchCommand({
  name: 'justwatch',
  description:
    'Find which streaming platforms in Chile offer a movie or series',
  hint: 'Title of the movie or series (e.g. Inception)',
  reply: async term => {
    const movie = await getMovieStreaming(term);

    return {
      embeds: [buildMovieEmbed(movie)],
      components: [
        buildLinkRow({
          emoji: '🍿',
          label: 'Ver en JustWatch',
          url: movie.website,
        }),
      ],
    };
  },
});
