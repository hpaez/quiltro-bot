import { search as searchJustWatch } from '../integrations/justwatch';
import { slugify } from '../helper/string';
import HelpersUtils from '../helper/utils';
import { NotFoundError } from '../helper/errors';
import { EmbedMovie } from './type';
import { SearchMovie } from '../integrations/justwatch.types';

/**
 * Retrieves information about a movie or series from JustWatch based on the provided search query.
 * Throws a NotFoundError / UpstreamError when nothing can be fetched.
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

  if (!items.length) {
    throw new NotFoundError(
      `No encontré ninguna película o serie llamada "${searchMovie}" :c`,
    );
  }

  const movie = items[0];
  const providersFiltered = HelpersUtils.getFilteredProviders({
    movie,
    providers: HelpersUtils.providers,
  });
  const year = movie.original_release_year
    ? ` (${movie.original_release_year})`
    : '';
  const title = `¿Dónde ver ${movie.title}?`;
  const description =
    providersFiltered.length > 0
      ? `Puedes ver ${movie.title}${year} en: ${providersFiltered}.`
      : `No se encontró ${movie.title} en ninguna plataforma de streaming.`;
  const poster = movie.poster
    ? `https://images.justwatch.com${movie.poster.replace(
        '{profile}',
        's592',
      )}/${slugify(movie.title)}`
    : '';
  const website = `https://www.justwatch.com${movie.full_path}`;

  return {
    title,
    description,
    poster,
    website,
  };
}
