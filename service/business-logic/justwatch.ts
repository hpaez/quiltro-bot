import { search as searchJustWatch } from '../integrations/justwatch';
import { formatStringToSlug } from '../helper/string';
import { getFilteredProviders, providers } from '../helper/utils';
import { EmbedMovie } from './type';

export default async function justWatch(
  searchMovie: string,
): Promise<EmbedMovie> {
  const items = await searchJustWatch({
    page: 1,
    pageSize: 1,
    query: searchMovie,
  });

  if (items && items.length) {
    const movie = items[0];
    const providersFiltered = getFilteredProviders(movie, providers);
    const title = `Dónde ver ${movie.title}?`;
    const description =
      providersFiltered.length > 0
        ? `Puedes ver ${movie.title} (${movie.original_release_year}) en: ${providersFiltered}.`
        : `No se encontró en ninguna de plataforma de streaming para ver ${movie.title}.`;
    const poster = `https://images.justwatch.com${movie.poster.replace(
      '{profile}',
      's592',
    )}/${formatStringToSlug(movie.title)}`;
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
