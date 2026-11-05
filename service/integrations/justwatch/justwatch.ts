import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type {
  JustWatchItem,
  JustWatchSearchOptions,
  JustWatchSearchResponse,
} from './justwatch.types';

const BASE_URL = 'https://apis.justwatch.com/content';
const LOCALE = 'es_CL';

/**
 * Searches titles (movies and series) on JustWatch.
 *
 * NOTE: this uses the legacy REST endpoint. JustWatch's current clients use
 * the (unofficial) GraphQL API at https://apis.justwatch.com/graphql. Migrating
 * is tracked in PLAN.md, it needs to be tested against the live API first.
 *
 * @param options - Page, page size and text to search.
 * @returns The titles found (possibly none).
 */
export async function searchTitles({
  page,
  pageSize,
  query,
}: JustWatchSearchOptions): Promise<JustWatchItem[]> {
  const data = await callUpstream(
    'JustWatch search',
    'Hubo un error al buscar tu película en JustWatch :c',
    async () => {
      const { data: body } = await http.post<JustWatchSearchResponse>(
        `${BASE_URL}/titles/${LOCALE}/popular`,
        // eslint-disable-next-line camelcase
        { page, page_size: pageSize, query },
      );
      return body;
    },
  );

  return data?.items ?? [];
}
