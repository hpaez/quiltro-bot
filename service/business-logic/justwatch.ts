import { search as searchJustWatch } from '../integrations/justwatch';
import { slugify } from '../helper/string';
import HelpersUtils from '../helper/utils';
import { EmbedMovie } from './type';
import { SearchMovie } from '../integrations/justwatch.types';

/**
 * Retrieves information about a movie or series from JustWatch based on the provided search query.
 *
 * @param {object} args
 * @param {string} args.searchMovie - The search query for the movie or series.
 * @return {Promise<EmbedMovie>} The embedded movie information including title, description, poster, and website.
 */
export default async function justWatch({
  searchMovie,
}: SearchMovie): Promise<EmbedMovie> {
  const items = await searchJustWatch({
    page: 1,
    pageSize: 1,
    query: searchMovie,
  });

  if (items && items.length) {
    const movie = items[0];
    const providersFiltered = HelpersUtils.getFilteredProviders({
      movie,
      providers: HelpersUtils.providers,
    });
    const title = `Dónde ver ${movie.title}?`;
    const description =
      providersFiltered.length > 0
        ? `Puedes ver ${movie.title} (${movie.original_release_year}) en: ${providersFiltered}.`
        : `No se encontró en ninguna de plataforma de streaming para ver ${movie.title}.`;
    const poster = `https://images.justwatch.com${movie.poster.replace(
      '{profile}',
      's592',
    )}/${slugify(movie.title)}`;
    const website = `https://www.justwatch.com${movie.full_path}`;

    return {
      title,
      description,
      poster,
      website,
    };
  }

  return {
    title: 'Error al buscarla',
    description: 'No existe ninguna película con este nombre.',
    poster: 'https://i.kym-cdn.com/photos/images/original/000/236/756/b33.jpg',
    website: 'https://www.justwatch.com',
  };
}
