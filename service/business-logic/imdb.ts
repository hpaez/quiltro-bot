import { UpstreamError } from '../helper/errors';
import { logger } from '../helper/logger';
import { formatNumber } from '../helper/price';
import { shorten } from '../helper/string';
import { findTitle, getDetails } from '../integrations/imdb';
import type { ImdbDetails } from '../integrations/imdb';
import type { ImdbEmbedData, MarketEmbedField } from './embed.types';

const MAX_PLOT_LENGTH = 400;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

/** Names of the kinds of title, for the embed. */
const KIND_LABELS: Record<string, string> = {
  movie: 'Película',
  tvSeries: 'Serie',
  tvMiniSeries: 'Miniserie',
  tvMovie: 'Película para TV',
  tvSpecial: 'Especial de TV',
  tvShort: 'Corto de TV',
  short: 'Cortometraje',
};

/**
 * Writes a length the way people say it.
 *
 * @param seconds - Length in seconds.
 * @returns For example `2 h 28 min`, or `45 min`.
 */
function formatRuntime(seconds: number): string {
  const minutes = Math.round(seconds / SECONDS_PER_MINUTE);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * Builds the fields, leaving out what IMDb did not send.
 *
 * @param details - What IMDb knows about the title.
 * @param cast - Main actors from the search box.
 * @returns The fields in the order the embed shows them.
 */
function buildFields(
  details: ImdbDetails | undefined,
  cast: string | undefined,
): MarketEmbedField[] {
  const rating =
    details?.rating === undefined
      ? undefined
      : `⭐ **${formatNumber(details.rating, 1)}** / 10${
          details.votes === undefined
            ? ''
            : ` · ${formatNumber(details.votes, 0)} votos`
        }`;
  const candidates: [string, string | undefined, boolean][] = [
    ['Puntaje', rating, false],
    [
      'Tipo',
      details?.kind ? (KIND_LABELS[details.kind] ?? details.kind) : undefined,
      true,
    ],
    [
      'Duración',
      details?.runtimeSeconds === undefined
        ? undefined
        : `${formatRuntime(details.runtimeSeconds)}${
            details.kind === 'tvSeries' || details.kind === 'tvMiniSeries'
              ? ' por episodio'
              : ''
          }`,
      true,
    ],
    [
      'Géneros',
      details && details.genres.length > 0
        ? details.genres.join(', ')
        : undefined,
      true,
    ],
    ['Reparto', cast, false],
  ];

  return candidates.flatMap(([name, value, inline]) =>
    value ? [{ name, value, inline }] : [],
  );
}

/**
 * Finds a movie or series and gathers its IMDb rating and details.
 *
 * @param query - Title written by the user.
 * @returns What the embed shows.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When the search fails.
 */
export async function getImdb(query: string): Promise<ImdbEmbedData> {
  const title = await findTitle(query);

  // Without the details the title is still worth showing.
  let details: ImdbDetails | undefined;
  try {
    details = await getDetails(title.id);
  } catch (error) {
    if (!(error instanceof UpstreamError)) throw error;
    logger.warn('IMDb details unavailable, showing the search result only');
  }

  const years = title.year
    ? details?.endYear && details.endYear !== title.year
      ? ` (${title.year}–${details.endYear})`
      : ` (${title.year})`
    : '';

  return {
    title: `${title.name}${years}`,
    url: `https://www.imdb.com/title/${title.id}/`,
    description: details?.plot
      ? shorten(details.plot, MAX_PLOT_LENGTH)
      : 'IMDb no entregó la sinopsis.',
    poster: title.poster,
    fields: buildFields(details, title.cast),
  };
}
