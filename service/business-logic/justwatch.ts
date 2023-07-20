import { search as searchJustWatch } from '../integrations/justwatch';
import { formatStringToSlug } from '../helper/string';
import { getFilteredProviders, providers } from '../helper/utils';
import { JustWatch } from './justwatch.type';

export default async function justWatch(searchMovie: string): Promise<JustWatch> {
  const items = await searchJustWatch({
    page: 1,
    pageSize: 1,
    query: searchMovie
  });

  if (items && items.length) {
    const movie = items[0];
    const providersFiltered = getFilteredProviders(movie, providers);
    const description = providersFiltered.length > 0 ? `Puedes ver ${movie.title} (${movie.original_release_year}) en: ${providersFiltered}.` : `No se encontró en ninguna de plataforma de streaming para ver ${movie.title}.`;
    const title = `Dónde ver ${movie.title}?`;
    const poster = `https://images.justwatch.com${movie.poster.replace('{profile}', 's592')}/${formatStringToSlug(movie.title)}`;
    const website = `https://www.justwatch.com${movie.full_path}`;

    return {
      title,
      poster,
      description,
      website,
    };
  }

  return {
    title: 'Error al buscarla',
    poster: 'https://i.kym-cdn.com/photos/images/original/000/236/756/b33.jpg',
    description: 'No existe ninguna película con este nombre.',
    website: 'https://www.justwatch.com',
  };
}
