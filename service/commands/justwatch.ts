import { getMovieStreaming } from '../business-logic/justwatch';
import { buildMovieEmbed } from './embeds/justwatch';
import { buildLinkRow } from './shared/link-row';
import { defineSearchCommand } from './shared/search-command';

export const { data, execute } = defineSearchCommand({
  name: 'justwatch',
  description:
    'Details of a movie or series and where to watch it in Chile (JustWatch)',
  hint: 'Title of the movie or series (e.g. Inception)',
  reply: async term => {
    const movie = await getMovieStreaming(term);

    return {
      embeds: [buildMovieEmbed(movie)],
      components: [
        buildLinkRow({
          emoji: '🍿',
          label: 'Ver en JustWatch',
          url: movie.url,
        }),
      ],
    };
  },
});
