import axios from 'axios';
import {
  Item,
  JustWatchSearch,
  SearchParams,
} from './justwatch.types';

const API_DOMAIN = 'apis.justwatch.com';
const BASE_URL = `https://${API_DOMAIN}/content`;
const locale = 'es_CL';

/**
 * Searches for items based on the provided parameters.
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
  query
}: SearchParams): Promise<Item[]> {
  try {
    const endpoint = `${BASE_URL}/titles/${locale}/popular`;
    const headers = {
      'content-type': 'text/json',
    };

    const {
      data: { items },
    } = await axios.post<JustWatchSearch>(
      endpoint,
      {
        page,
        'page_size': pageSize,
        query,
      },
      { headers },
    );

    return items;
  } catch (error) {
    throw new Error('Hubo un error al buscar tu película en JustWatch :c');
  }
}
