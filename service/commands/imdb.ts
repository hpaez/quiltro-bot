import { EmbedBuilder } from 'discord.js';
import { getImdb } from '../business-logic/imdb';
import type { ImdbEmbedData } from '../business-logic/types/imdb.types';
import { buildLinkRow } from './shared/link-row';
import { defineSearchCommand } from './shared/search-command';

/**
 * Builds the embed with the IMDb card of a movie or series.
 *
 * @param movie - The title and its details, from the business logic.
 * @returns The embed ready to be sent.
 */
function buildImdbEmbed(movie: ImdbEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(0xf5c518)
    .setTitle(movie.title)
    .setURL(movie.url)
    .setAuthor({
      name: 'IMDb',
      iconURL:
        'https://m.media-amazon.com/images/G/01/imdb/images/social/imdb_logo.png',
      url: 'https://www.imdb.com',
    })
    .addFields(movie.fields)
    .setFooter({
      text: 'Fuente: IMDb y JustWatch. Uso personal, no comercial.',
    });

  if (movie.description) {
    embed.setDescription(movie.description);
  }
  if (movie.poster) {
    embed.setImage(movie.poster);
  }

  return embed;
}

export const { data, execute } = defineSearchCommand({
  name: 'imdb',
  description: 'Shows the IMDb rating and details of a movie or series',
  hint: 'Title of the movie or series (e.g. Breaking Bad)',
  reply: async term => {
    const movie = await getImdb(term);

    return {
      embeds: [buildImdbEmbed(movie)],
      components: [
        buildLinkRow(
          { emoji: '⭐', label: 'Ver en IMDb', url: movie.url },
          ...(movie.justWatchUrl
            ? [{ emoji: '🍿', label: 'Dónde verla', url: movie.justWatchUrl }]
            : []),
        ),
      ],
    };
  },
});
