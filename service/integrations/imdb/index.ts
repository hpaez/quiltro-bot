import { NotFoundError } from '../../helper/errors';
import { dig, isRecord, numberOf, stringOf } from '../../helper/guards';
import { http } from '../../helper/http';
import { cachedUpstream } from '../../helper/upstream';
import type { ImdbDetails, ImdbTitle } from './types';

export type { ImdbDetails, ImdbTitle } from './types';

const SUGGESTION_URL = 'https://v3.sg.media-imdb.com/suggestion/x';
const GRAPHQL_URL = 'https://api.graphql.imdb.com/';
const SEARCH_TTL_MS = 60 * 60_000;
const DETAILS_TTL_MS = 60 * 60_000;
const TITLE_ID = /^tt\d+$/;
/** Kinds of title the command shows (people, franchises and the like are left out). */
const TITLE_KINDS = new Set([
  'movie',
  'tvSeries',
  'tvMiniSeries',
  'tvMovie',
  'tvSpecial',
  'tvShort',
  'short',
]);

const DETAILS_QUERY = `
query Title($id: ID!) {
  title(id: $id) {
    titleType { id }
    releaseYear { endYear }
    ratingsSummary { aggregateRating voteCount }
    runtime { seconds }
    genres { genres { text } }
    plot { plotText { plainText } }
  }
}`;

/**
 * Checks one suggestion of the search box.
 *
 * @param raw - What IMDb sent for one suggestion.
 * @returns The title, or `undefined` when it is a person, a franchise or a clip.
 */
function parseSuggestion(raw: unknown): ImdbTitle | undefined {
  if (!isRecord(raw)) return undefined;

  const id = stringOf(raw.id);
  const name = stringOf(raw.l);
  const kind = stringOf(raw.qid);
  if (!id || !TITLE_ID.test(id) || !name || !kind || !TITLE_KINDS.has(kind)) {
    return undefined;
  }

  const image = stringOf(dig(raw, 'i', 'imageUrl'));
  return {
    id,
    name,
    year: numberOf(raw.y),
    cast: stringOf(raw.s),
    poster: image?.startsWith('https://') ? image : undefined,
  };
}

/**
 * Finds the movie or series that best matches a text.
 *
 * @param query - Title written by the user, in English or Spanish.
 * @returns The first title IMDb suggests.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When IMDb fails.
 */
export async function findTitle(query: string): Promise<ImdbTitle> {
  const text = query.trim();

  const suggestions = await cachedUpstream(
    `imdb:search:${text.toLowerCase()}`,
    SEARCH_TTL_MS,
    'IMDb search',
    '🛠️ No pude consultar IMDb. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(
        `${SUGGESTION_URL}/${encodeURIComponent(text)}.json`,
      );
      const list = dig(data, 'd');
      if (!Array.isArray(list)) throw new Error('Unexpected IMDb answer');

      return (list as unknown[]).flatMap(raw => parseSuggestion(raw) ?? []);
    },
  );

  const [first] = suggestions;
  if (!first) {
    throw new NotFoundError(
      `🔍 No encontré ninguna película ni serie llamada **${text}** en IMDb.`,
    );
  }
  return first;
}

/**
 * Gets the rating, length, genres and plot of a title.
 *
 * @param id - IMDb id of the title (`tt1375666`).
 * @returns What IMDb knows about it.
 * @throws {UpstreamError} When IMDb fails or does not know the title.
 */
export const getDetails = (id: string): Promise<ImdbDetails> =>
  cachedUpstream(
    `imdb:details:${id}`,
    DETAILS_TTL_MS,
    'IMDb details',
    '🛠️ Encontré el título, pero IMDb no me dio sus detalles.',
    async () => {
      const { data } = await http.post<unknown>(GRAPHQL_URL, {
        query: DETAILS_QUERY,
        variables: { id },
      });
      const title = dig(data, 'data', 'title');
      if (!isRecord(title)) throw new Error('Unexpected IMDb details');

      const genres = dig(title, 'genres', 'genres');
      return {
        kind: stringOf(dig(title, 'titleType', 'id')),
        rating: numberOf(dig(title, 'ratingsSummary', 'aggregateRating')),
        votes: numberOf(dig(title, 'ratingsSummary', 'voteCount')),
        runtimeSeconds: numberOf(dig(title, 'runtime', 'seconds')),
        endYear: numberOf(dig(title, 'releaseYear', 'endYear')),
        genres: Array.isArray(genres)
          ? (genres as unknown[]).flatMap(
              genre => stringOf(dig(genre, 'text')) ?? [],
            )
          : [],
        plot: stringOf(dig(title, 'plot', 'plotText', 'plainText')),
      };
    },
  );
