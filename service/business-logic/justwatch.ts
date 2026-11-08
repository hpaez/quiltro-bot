import { NotFoundError } from '../helper/errors';
import { searchTitles } from '../integrations/justwatch';
import type { MovieEmbedData } from './types/justwatch.types';

const SITE_URL = 'https://www.justwatch.com';

/**
 * Finds where a movie or series can be watched.
 * Throws a NotFoundError / UpstreamError when nothing can be fetched.
 *
 * @param query - Name of the movie or series.
 * @returns The title and its streaming platforms, formatted for the embed.
 */
export async function getMovieStreaming(
  query: string,
): Promise<MovieEmbedData> {
  const [movie] = await searchTitles({ count: 1, query });

  if (!movie) {
    throw new NotFoundError(
      `🍿 No encontré ninguna película o serie llamada **${query}**. Prueba con el título original o revisa cómo lo escribiste.`,
      'movie popcorn confused',
    );
  }

  const providers = movie.providers.join(', ');
  const year = movie.releaseYear ? ` (${movie.releaseYear})` : '';

  return {
    title: `¿Dónde ver ${movie.title}?`,
    description: providers
      ? `Puedes ver ${movie.title}${year} en: ${providers}.`
      : `No se encontró ${movie.title} en ninguna plataforma de streaming.`,
    poster: movie.posterUrl,
    website: `${SITE_URL}${movie.fullPath}`,
  };
}
