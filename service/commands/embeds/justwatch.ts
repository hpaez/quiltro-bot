import { EmbedBuilder } from 'discord.js';
import type { MovieEmbedData } from '../../business-logic/types/justwatch.types';
import { t } from '../../i18n/i18n';

const COLOR = 0xfbc500;

/**
 * Builds the embed with what JustWatch knows about a movie or series and
 * where it can be watched.
 *
 * @param movie - The title and its details, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildMovieEmbed(movie: MovieEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(movie.title)
    .setURL(movie.url)
    .setAuthor({
      name: 'JustWatch',
      iconURL:
        'https://www.justwatch.com/appassets/img/logo/JustWatch-logo-large.png',
      url: 'https://www.justwatch.com',
    })
    .addFields(movie.fields)
    .setFooter({
      text: t({ id: 'common.dataFrom', params: { source: 'JustWatch' } }),
    });

  if (movie.description) {
    embed.setDescription(movie.description);
  }
  if (movie.poster) {
    embed.setThumbnail(movie.poster);
  }
  if (movie.backdrop) {
    embed.setImage(movie.backdrop);
  }

  return embed;
}
