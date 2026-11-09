import { UpstreamError } from '../helper/errors';
import { logger } from '../helper/logger';
import { formatNumber } from '../helper/price';
import { shorten } from '../helper/string';
import { searchDetails } from '../integrations/justwatch';
import type { JustWatchDetails } from '../integrations/types/justwatch.types';
import { findTitle } from '../integrations/imdb';
import type { ImdbTitle } from '../integrations/types/imdb.types';
import type { ImdbEmbedData } from './types/imdb.types';
import type { MarketEmbedField } from './types/market.types';

const JUSTWATCH_URL = 'https://www.justwatch.com';
const MAX_PLOT_LENGTH = 400;
/** How many JustWatch results to look through for the title IMDb found. */
const DETAILS_CANDIDATES = 10;
const MINUTES_PER_HOUR = 60;

/** Names of the kinds of title, for the embed. */
const KIND_LABELS: Record<JustWatchDetails['kind'], string> = {
  movie: 'Película',
  series: 'Serie',
};

/**
 * Writes a length the way people say it.
 *
 * @param minutes - Length in minutes.
 * @returns For example `2 h 28 min`, or `45 min`.
 */
function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * Builds the fields, leaving out what is not known.
 *
 * @param details - What JustWatch knows about the title.
 * @param cast - Main actors from the IMDb search box.
 * @returns The fields in the order the embed shows them.
 */
function buildFields(
  details: JustWatchDetails | undefined,
  cast: string | undefined,
): MarketEmbedField[] {
  const rating =
    details?.imdbScore === undefined
      ? undefined
      : `⭐ **${formatNumber(details.imdbScore, 1)}** / 10${
          details.imdbVotes === undefined
            ? ''
            : ` · ${formatNumber(details.imdbVotes, 0)} votos`
        }`;
  const runtime =
    details?.runtimeMinutes === undefined || details.runtimeMinutes === 0
      ? undefined
      : `${formatRuntime(details.runtimeMinutes)}${
          details.kind === 'series' ? ' por episodio' : ''
        }`;
  const candidates: [string, string | undefined, boolean][] = [
    ['Puntaje', rating, true],
    ['Tipo', details ? KIND_LABELS[details.kind] : undefined, true],
    ['Duración', runtime, true],
    [
      'Géneros',
      details && details.genres.length > 0
        ? details.genres.join(', ')
        : undefined,
      false,
    ],
    ['Reparto', cast, false],
  ];

  return candidates.flatMap(([name, value, inline]) =>
    value ? [{ name, value, inline }] : [],
  );
}

/**
 * Looks for the title on JustWatch to get its score, length, genres and plot.
 * The match is by IMDb id, so a title with the same name is never mixed up.
 *
 * @param title - The title found on IMDb.
 * @returns The details, or `undefined` when JustWatch fails or does not list it.
 */
async function findDetails(
  title: ImdbTitle,
): Promise<JustWatchDetails | undefined> {
  try {
    const candidates = await searchDetails({
      count: DETAILS_CANDIDATES,
      query: title.name,
    });
    return candidates.find(candidate => candidate.imdbId === title.id);
  } catch (error) {
    // Without the details the title is still worth showing.
    if (!(error instanceof UpstreamError)) throw error;
    logger.warn(
      'JustWatch details unavailable, showing the search result only',
    );
    return undefined;
  }
}

/**
 * Finds a movie or series and gathers its IMDb rating and details.
 *
 * @param query - Title written by the user.
 * @returns What the embed shows.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When the IMDb search fails.
 */
export async function getImdb(query: string): Promise<ImdbEmbedData> {
  const title = await findTitle(query);
  const details = await findDetails(title);

  return {
    title: title.year ? `${title.name} (${title.year})` : title.name,
    url: `https://www.imdb.com/title/${title.id}/`,
    description: details?.description
      ? shorten(details.description, MAX_PLOT_LENGTH)
      : undefined,
    poster: title.poster,
    fields: buildFields(details, title.cast),
    justWatchUrl: details ? `${JUSTWATCH_URL}${details.fullPath}` : undefined,
  };
}
