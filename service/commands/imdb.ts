import { EmbedBuilder } from 'discord.js';
import { getImdb } from '../business-logic/imdb';
import type { ImdbEmbedData } from '../business-logic/embed.types';
import { defineSearchCommand } from './search-command';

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
    .setDescription(movie.description)
    .addFields(movie.fields)
    .setFooter({ text: 'Fuente: IMDb. Uso personal, no comercial.' });

  return movie.poster ? embed.setThumbnail(movie.poster) : embed;
}

/** The `/imdb` slash command: IMDb rating and details of a movie or series. */
export const { data, execute } = defineSearchCommand({
  name: 'imdb',
  description: 'Shows the IMDb rating and details of a movie or series',
  hint: 'Title of the movie or series (e.g. Breaking Bad)',
  reply: async term => ({ embeds: [buildImdbEmbed(await getImdb(term))] }),
});
