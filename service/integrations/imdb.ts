import { NotFoundError } from '../helper/errors';
import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { ImdbTitle } from './types/imdb.types';

export type { ImdbTitle } from './types/imdb.types';

const SUGGESTION_URL = 'https://v3.sg.media-imdb.com/suggestion/x';
const SEARCH_TTL_MS = 60 * 60_000;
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
