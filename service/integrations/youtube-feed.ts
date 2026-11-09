import * as cheerio from 'cheerio';
import { NotFoundError } from '../helper/errors';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { YoutubeFeed, YoutubeFeedVideo } from './types/feeds.types';

const FEED_URL = 'https://www.youtube.com/feeds/videos.xml';
const SITE_URL = 'https://www.youtube.com';
/** The id of a channel: `UC` and 22 characters. */
const CHANNEL_ID = /^UC[\w-]{22}$/;
/** A link to a channel by its id. */
const CHANNEL_URL = /youtube\.com\/channel\/(UC[\w-]{22})/i;
/** A `@name`, with or without the `@`. */
const HANDLE = /^@?([\w.-]{3,30})$/;
/** A link to a channel by its `@name`. */
const HANDLE_URL = /youtube\.com\/(@[\w.-]{3,30})/i;
/** Where a channel page says which channel it is. */
const PAGE_CHANNEL_ID =
  /(?:"channelId":"|"externalId":"|youtube\.com\/channel\/)(UC[\w-]{22})/;

/**
 * Reads the videos that a channel published lately, from its public feed (no key).
 *
 * @param channelId - Id of the channel (`UC` and 22 characters).
 * @returns The channel and its latest videos, the newest first.
 * @throws {NotFoundError} When the channel does not exist.
 * @throws {UpstreamError} When YouTube fails.
 */
export async function getYoutubeFeed(channelId: string): Promise<YoutubeFeed> {
  const xml = await callUpstream(
    'YouTube feed',
    '🛠️ YouTube no me respondió. Prueba de nuevo en unos minutos.',
    async () => {
      try {
        return (
          await http.get<string>(
            `${FEED_URL}?channel_id=${encodeURIComponent(channelId)}`,
          )
        ).data;
      } catch (error) {
        if (
          error instanceof Error &&
          'status' in error &&
          error.status === 404
        ) {
          return undefined;
        }
        throw error;
      }
    },
  );
  if (typeof xml !== 'string') {
    throw new NotFoundError('🔍 No encontré ese canal de YouTube.');
  }

  const $ = cheerio.load(xml, { xmlMode: true });
  const videos: YoutubeFeedVideo[] = $('entry')
    .toArray()
    .flatMap(entry => {
      const item = $(entry);
      const id = item.find('yt\\:videoId').first().text().trim();
      const title = item.find('title').first().text().trim();
      const publishedAt = Date.parse(item.find('published').first().text());
      if (!id || !title || Number.isNaN(publishedAt)) return [];

      return [{ id, title, url: `${SITE_URL}/watch?v=${id}`, publishedAt }];
    })
    .sort((a, b) => b.publishedAt - a.publishedAt);

  return {
    channelId,
    channelTitle: $('feed > title').first().text().trim() || channelId,
    videos,
  };
}

/**
 * Finds the id of a channel from what a person writes: the id, the link of the channel or
 * its `@name`.
 *
 * @param input - Id, link or `@name`.
 * @returns The id of the channel.
 * @throws {NotFoundError} When nothing in the text points to a channel.
 * @throws {UpstreamError} When YouTube fails while looking for the `@name`.
 */
export async function resolveYoutubeChannel(input: string): Promise<string> {
  const text = input.trim();
  if (CHANNEL_ID.test(text)) return text;

  const fromUrl = CHANNEL_URL.exec(text)?.[1];
  if (fromUrl) return fromUrl;

  const found = HANDLE_URL.exec(text)?.[1] ?? HANDLE.exec(text)?.[1];
  if (!found) {
    throw new NotFoundError(
      '🔍 No entendí ese canal. Pega su link, su @nombre o su id (empieza con UC).',
    );
  }

  const handle = found.startsWith('@') ? found : `@${found}`;
  const page = await callUpstream(
    'YouTube channel page',
    '🛠️ YouTube no me respondió. Prueba de nuevo en unos minutos.',
    async () => (await http.get<string>(`${SITE_URL}/${handle}`)).data,
  );
  const id =
    typeof page === 'string' ? PAGE_CHANNEL_ID.exec(page)?.[1] : undefined;
  if (!id)
    throw new NotFoundError(`🔍 No encontré el canal ${handle} en YouTube.`);

  return id;
}
