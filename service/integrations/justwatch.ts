import axios from 'axios';
import { Item, JustWatchSearch, SearchParams } from './justwatch.types';
import { convertKeysToSnakeCase } from '../helper/object';

const API_DOMAIN = 'apis.justwatch.com';
const BASE_URL = `https://${API_DOMAIN}/content`;
const locale = 'es_CL';

export async function search(params: SearchParams): Promise<Item[]> {
  try {
    const endpoint = `${BASE_URL}/titles/${locale}/popular`;
    const headers = {
      'content-type': 'text/json',
    };

    const {
      data: { items },
    } = await axios.post<JustWatchSearch>(
      endpoint,
      convertKeysToSnakeCase(params),
      { headers },
    );

    return items;
  } catch (error) {
    throw new Error('Hubo un error al buscar tu película en JustWatch :c');
  }
}
