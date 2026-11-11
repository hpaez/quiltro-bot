import * as cheerio from 'cheerio';
import { NotFoundError } from '../helper/errors';
import { dig, isRecord, stringOf } from '../helper/guards';
import { HttpError, http } from '../helper/http';
import { cachedUpstream, callUpstream } from '../helper/upstream';
import type {
  YoutubeFeed,
  YoutubeFeedVideo,
  YoutubePlaylist,
  YoutubeVideo,
  YoutubeVideoInfo,
} from './types/youtube.types';

const SITE_URL = 'https://www.youtube.com';
const PLAYLIST_URL = `${SITE_URL}/playlist`;
const OEMBED_URL = `${SITE_URL}/oembed`;
const FEED_URL = `${SITE_URL}/feeds/videos.xml`;
const UNAVAILABLE =
  '🛠️ YouTube no me respondió. Prueba de nuevo en unos minutos.';
const PLAYLIST_TTL_MS = 10 * 60_000;
const VIDEO_TTL_MS = 60 * 60_000;
const INITIAL_DATA = /var ytInitialData = (\{[\s\S]*?\});<\/script>/;
const VIDEO_ID = /^[\w-]{11}$/;
const CLOCK = /^\d+(?::\d{2}){1,2}$/;
const CHANNEL_ID = /^UC[\w-]{22}$/;
const CHANNEL_URL = /youtube\.com\/channel\/(UC[\w-]{22})/i;
const HANDLE = /^@?([\w.-]{3,30})$/;
const HANDLE_URL = /youtube\.com\/(@[\w.-]{3,30})/i;
const PAGE_CHANNEL_ID =
  /(?:"channelId":"|"externalId":"|youtube\.com\/channel\/)(UC[\w-]{22})/;

/**
 * Finds every value stored under a key, at any depth.
 *
 * @param value - Anything, usually the data of a page.
 * @param key - Name of the field.
 * @param found - Where the values are gathered.
 * @returns The values, in the order they appear.
 */
function collect(
  value: unknown,
  key: string,
  found: unknown[] = [],
): unknown[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collect(item, key, found);
    }
  } else if (isRecord(value)) {
    for (const [name, child] of Object.entries(value)) {
      if (name === key) {
        found.push(child);
      } else {
        collect(child, key, found);
      }
    }
  }
  return found;
}

/**
 * @param text - A length as the thumbnail shows it (`4:54`).
 * @returns The length in milliseconds, or `undefined` when it is not a length.
 */
function clockToMs(text: unknown): number | undefined {
  if (typeof text !== 'string' || !CLOCK.test(text)) {
    return undefined;
  }

  const seconds = text
    .split(':')
    .reduce((total, part) => total * 60 + Number(part), 0);
  return seconds * 1000;
}

/**
 * Checks one video of the playlist (a `lockupViewModel` of the page).
 *
 * @param raw - What the page has for one video.
 * @returns The video, or `undefined` when it is something else or lacks an id or a title.
 */
function parseVideo(raw: unknown): YoutubeVideo | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }

  const id = stringOf(raw.contentId);
  const type = stringOf(raw.contentType);
  if (!id || !VIDEO_ID.test(id) || (type && !type.includes('VIDEO'))) {
    return undefined;
  }

  const metadata = dig(raw, 'metadata', 'lockupMetadataViewModel');
  const title = stringOf(dig(metadata, 'title', 'content'));
  if (!title) {
    return undefined;
  }

  const channel = stringOf(
    dig(
      metadata,
      'metadata',
      'contentMetadataViewModel',
      'metadataRows',
      '0',
      'metadataParts',
      '0',
      'text',
      'content',
    ),
  );
  const durationMs = collect(raw.contentImage, 'thumbnailBadgeViewModel')
    .map(badge => clockToMs(dig(badge, 'text')))
    .find(ms => ms !== undefined);

  return { id, title, channel, durationMs };
}

/**
 * Pulls the playlist out of its page.
 *
 * @param html - The page, as YouTube sends it.
 * @returns Its name and its videos.
 * @throws {Error} When the page no longer has the expected shape.
 */
function readPlaylist(html: unknown): YoutubePlaylist {
  const json =
    typeof html === 'string' ? INITIAL_DATA.exec(html)?.[1] : undefined;
  if (!json) {
    throw new Error('YouTube playlist page without data');
  }

  const data: unknown = JSON.parse(json);
  const [header] = collect(data, 'pageHeaderViewModel');
  const name =
    stringOf(dig(header, 'title', 'dynamicTextViewModel', 'text', 'content')) ??
    stringOf(dig(data, 'metadata', 'playlistMetadataRenderer', 'title'));

  return {
    name,
    videos: collect(data, 'lockupViewModel').flatMap(
      raw => parseVideo(raw) ?? [],
    ),
  };
}

/**
 * Reads the videos of a public or unlisted YouTube playlist.
 *
 * @param id - The value of `list=` in its link.
 * @returns Its name and its videos (about the first 100).
 * @throws {UpstreamError} When YouTube fails or changes its page.
 */
export function getYoutubePlaylist(id: string): Promise<YoutubePlaylist> {
  return cachedUpstream(
    `youtube:playlist:${id}`,
    PLAYLIST_TTL_MS,
    'YouTube playlist',
    '🛠️ No pude leer esa playlist de YouTube. Revisa que no sea privada o prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(PLAYLIST_URL, {
        params: { list: id },
        headers: { 'accept-language': 'es-CL' },
      });
      return readPlaylist(data);
    },
  );
}

/**
 * Asks YouTube the title of a video (oEmbed), which works even when the video itself
 * cannot be loaded from the server.
 *
 * @param id - The 11 characters after `watch?v=`.
 * @returns Its title and channel.
 * @throws {UpstreamError} When YouTube fails or the video is private or gone.
 */
export function getYoutubeVideoInfo(id: string): Promise<YoutubeVideoInfo> {
  return cachedUpstream(
    `youtube:video:${id}`,
    VIDEO_TTL_MS,
    'YouTube oEmbed',
    '🛠️ No pude cargar ese video de YouTube. Revisa que sea público o prueba con su nombre.',
    async () => {
      const { data } = await http.get<unknown>(OEMBED_URL, {
        params: {
          format: 'json',
          url: `${SITE_URL}/watch?v=${id}`,
        },
      });
      const title = stringOf(dig(data, 'title'));
      if (!title) {
        throw new Error('YouTube oEmbed without a title');
      }

      return { title, channel: stringOf(dig(data, 'author_name')) };
    },
  );
}

/**
 * Reads the videos that a channel published lately, from its public feed (no key).
 *
 * @param channelId - Id of the channel (`UC` and 22 characters).
 * @returns The channel and its latest videos, the newest first.
 * @throws {NotFoundError} When the channel does not exist.
 * @throws {UpstreamError} When YouTube fails.
 */
export async function getYoutubeFeed(channelId: string): Promise<YoutubeFeed> {
  const xml = await callUpstream('YouTube feed', UNAVAILABLE, async () => {
    try {
      return (
        await http.get<string>(
          `${FEED_URL}?channel_id=${encodeURIComponent(channelId)}`,
        )
      ).data;
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        return undefined;
      }
      throw error;
    }
  });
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
      if (!id || !title || Number.isNaN(publishedAt)) {
        return [];
      }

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
  if (CHANNEL_ID.test(text)) {
    return text;
  }

  const fromUrl = CHANNEL_URL.exec(text)?.[1];
  if (fromUrl) {
    return fromUrl;
  }

  const found = HANDLE_URL.exec(text)?.[1] ?? HANDLE.exec(text)?.[1];
  if (!found) {
    throw new NotFoundError(
      '🔍 No entendí ese canal. Pega su link, su @nombre o su id (empieza con UC).',
    );
  }

  const handle = found.startsWith('@') ? found : `@${found}`;
  const page = await callUpstream(
    'YouTube channel page',
    UNAVAILABLE,
    async () => (await http.get<string>(`${SITE_URL}/${handle}`)).data,
  );
  const id =
    typeof page === 'string' ? PAGE_CHANNEL_ID.exec(page)?.[1] : undefined;
  if (!id) {
    throw new NotFoundError(`🔍 No encontré el canal ${handle} en YouTube.`);
  }

  return id;
}
