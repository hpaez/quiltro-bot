import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import { isAllowedUrl } from '../helper/url';
import type {
  ValorantApiMap,
  ValorantApiResponse,
} from './types/valorant-api.types';
import type { MessageKey } from '../i18n/types/i18n.types';

const BASE_URL = 'https://valorant-api.com/v1';
const IMAGE_HOSTS = ['valorant-api.com'];
const UNAVAILABLE: MessageKey = 'errors.valorantApi.unavailable';

/**
 * Lists the screenshots of the maps played in competitive.
 *
 * @returns One wide screenshot (1920x1080) per competitive map, only those served by valorant-api.com.
 * @throws {UpstreamError} When valorant-api.com does not answer.
 */
export async function getMapSplashes(): Promise<string[]> {
  const maps = await callUpstream('Valorant maps', UNAVAILABLE, async () => {
    const { data } = await http.get<ValorantApiResponse<ValorantApiMap[]>>(
      `${BASE_URL}/maps`,
    );
    return data.data;
  });

  return maps.flatMap(map =>
    map.tacticalDescription !== null &&
    map.splash !== null &&
    isAllowedUrl({ url: map.splash, hosts: IMAGE_HOSTS })
      ? [map.splash]
      : [],
  );
}

/**
 * Downloads a picture of valorant-api.com. Any other host is refused.
 *
 * @param url - Address of the picture.
 * @returns The picture as it is served.
 * @throws {UpstreamError} When it cannot be downloaded or is not on valorant-api.com.
 */
export const downloadImage = (url: string): Promise<Buffer> =>
  callUpstream('Valorant image', UNAVAILABLE, () =>
    http.getBuffer(url, { hosts: IMAGE_HOSTS }),
  );
