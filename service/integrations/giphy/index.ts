import { config } from '../../helper/config';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type { GiphySearchResponse } from './types';

const BASE_URL = 'https://api.giphy.com/v1/gifs';
const RATING = 'pg-13';
/** Results to choose from: more than one so the same joke does not always show the same gif. */
const RESULTS = 10;

/**
 * Searches gifs about a topic and picks one of the best matches at random.
 *
 * @param query - What the gif should show (`earthquake`).
 * @returns The gif URL, or `undefined` when Giphy is not configured or finds nothing.
 * @throws {UpstreamError} When the request fails.
 */
export async function getGif(query: string): Promise<string | undefined> {
  const apiKey = config.GIPHY_API_KEY;
  if (!apiKey) return undefined;

  const body = await callUpstream(
    'Giphy search',
    'Hubo un error al buscar un gif en Giphy :c',
    async () => {
      const { data } = await http.get<GiphySearchResponse>(
        `${BASE_URL}/search`,
        {
          params: {
            // eslint-disable-next-line camelcase
            api_key: apiKey,
            q: query,
            limit: RESULTS,
            rating: RATING,
          },
        },
      );
      return data;
    },
  );

  const urls = body.data.flatMap(gif => gif.images?.original?.url ?? []);
  return urls[Math.floor(Math.random() * urls.length)];
}
