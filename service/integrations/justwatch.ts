import { Item, JustWatchSearch, SearchParams } from './justwatch.types';
import { http, describeHttpError } from '../helper/http';
import { UpstreamError } from '../helper/errors';
import { logger } from '../helper/logger';

const API_DOMAIN = 'apis.justwatch.com';
const BASE_URL = `https://${API_DOMAIN}/content`;
const locale = 'es_CL';

/**
 * Searches for items based on the provided parameters.
 *
 * NOTE: this uses the legacy REST endpoint. JustWatch's current clients use
 * the (unofficial) GraphQL API at https://apis.justwatch.com/graphql. Migrating
 * is tracked in PLAN.md, it needs to be tested against the live API first.
 *
 * @param {object} args
 * @param {number} args.page - The page number for pagination.
 * @param {number} args.pageSize - The size of the page for pagination.
 * @param {string} args.query - The search query.
 * @return {Promise<Item[]>} The items matching the search query.
 */
export async function search({
  page,
  pageSize,
  query,
}: SearchParams): Promise<Item[]> {
  try {
    const endpoint = `${BASE_URL}/titles/${locale}/popular`;

    const { data } = await http.post<JustWatchSearch>(
      endpoint,
      {
        page,
        // eslint-disable-next-line camelcase
        page_size: pageSize,
        query,
      },
      { headers: { 'content-type': 'application/json' } },
    );

    return data?.items ?? [];
  } catch (error) {
    logger.error('JustWatch search failed:', describeHttpError(error));
    throw new UpstreamError(
      'Hubo un error al buscar tu película en JustWatch :c',
    );
  }
}
