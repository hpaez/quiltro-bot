import axios, { Method } from 'axios';

const API_DOMAIN = 'apis.justwatch.com';
const locale = 'es_CL';

interface RequestParams {
  [key: string]: any;
}

async function request(method: Method, endpoint: string, params: RequestParams): Promise<any> {
  try {
    const response = await axios({
      method: method,
      url: `https://${API_DOMAIN}/content${endpoint}`,
      params: method === 'GET' ? params : undefined,
      data: method !== 'GET' ? JSON.stringify(params) : undefined,
      headers: method !== 'GET' ? { 'Content-Type': 'application/json' } : undefined,
    });

    return response.data;
  } catch (error: any) {
    if (error.response) {
      const { status, statusText } = error.response;
      throw new Error(`Request failed with status ${status}: ${statusText}`);
    } else {
      throw error;
    }
  }
}

export async function search(options: object): Promise<any> {
  const params: RequestParams = {
    'content_types': null,
    'presentation_types': null,
    'providers': null,
    'genres': null,
    'languages': null,
    'release_year_from': null,
    'release_year_until': null,
    'monetization_types': null,
    'min_price': null,
    'max_price': null,
    'scoring_filter_types': null,
    'cinema_release': null,
    'page': null,
    'page_size': null,
    ...options,
  };

  const url = `/titles/${locale}/popular`;

  return await request('POST', url, params);
}
