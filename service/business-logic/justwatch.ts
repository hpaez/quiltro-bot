import { slugify } from '../helper/string';
import { NotFoundError } from '../helper/errors';
import { searchTitles } from '../integrations/justwatch/justwatch';
import { JUSTWATCH_PROVIDERS } from '../integrations/justwatch/justwatch.providers';
import type { JustWatchItem } from '../integrations/justwatch/justwatch.types';
import type { MovieEmbedData } from './embed.types';

const SITE_URL = 'https://www.justwatch.com';
const IMAGES_URL = 'https://images.justwatch.com';
const POSTER_PROFILE = 's592';

/**
 * Lists the platforms offering the title.
 *
 * @param item - The title, with its offers.
 * @returns Platform names, without duplicates; ids we do not know are skipped.
 */
const getProviderNames = ({ offers }: JustWatchItem): string[] => {
  const providerIds = new Set(offers?.map(offer => offer.provider_id));

  return [...providerIds].flatMap(id => JUSTWATCH_PROVIDERS[id] ?? []);
};

/**
 * Builds the URL of the title's poster.
 *
 * @param item - The title, with its poster path.
 * @returns The image URL, or `undefined` when the title has no poster.
 */
const getPosterUrl = ({ poster, title }: JustWatchItem): string | undefined =>
  poster
    ? `${IMAGES_URL}${poster.replace('{profile}', POSTER_PROFILE)}/${slugify(title)}`
    : undefined;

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
  const [movie] = await searchTitles({ page: 1, pageSize: 1, query });

  if (!movie) {
    throw new NotFoundError(
      `No encontré ninguna película o serie llamada "${query}" :c`,
    );
  }

  const providers = getProviderNames(movie).join(', ');
  const year = movie.original_release_year
    ? ` (${movie.original_release_year})`
    : '';

  return {
    title: `¿Dónde ver ${movie.title}?`,
    description: providers
      ? `Puedes ver ${movie.title}${year} en: ${providers}.`
      : `No se encontró ${movie.title} en ninguna plataforma de streaming.`,
    poster: getPosterUrl(movie),
    website: `${SITE_URL}${movie.full_path}`,
  };
}
