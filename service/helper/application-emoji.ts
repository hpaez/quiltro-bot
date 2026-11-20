import { Resvg } from '@resvg/resvg-js';
import { http } from './http';
import { logger } from './logger';
import type {
  ApplicationEmojiRequest,
  EmojiCache,
} from './types/application-emoji.types';
import { isAllowedUrl } from './url';

const SVG = /\.svg(?:\?|$)/i;
const SVG_EMOJI_SIZE_PX = 128;
const MAX_IMAGE_BYTES = 1024 * 1024;
export const MAX_APPLICATION_EMOJIS = 1900;

/**
 * Downloads the image of a new emoji. It is always handed to Discord as a
 * file, never as a URL: discord.js would download a URL with no size limit
 * and would read a text that is not a URL as a file of the container. SVGs,
 * which Discord does not take, are drawn as PNG.
 *
 * @param request - Image the emoji is made from and hosts it may come from.
 * @returns The image, or the PNG drawn from the SVG.
 * @throws {Error} When the image cannot be downloaded.
 */
async function toAttachment({
  imageUrl,
  hosts,
}: ApplicationEmojiRequest): Promise<Buffer> {
  const image = await http.getBuffer(imageUrl, {
    hosts,
    maxBytes: MAX_IMAGE_BYTES,
  });
  if (!SVG.test(imageUrl)) {
    return image;
  }

  return new Resvg(image.toString('utf8'), {
    fitTo: { mode: 'width', value: SVG_EMOJI_SIZE_PX },
  })
    .render()
    .asPng();
}

const cache: EmojiCache = { byName: new Map() };

/**
 * Finds an emoji among the bot's emojis, creating it the first time.
 *
 * @param request - Client, emoji name, image and hosts it may come from.
 * @returns The emoji ready to use in a message (`<:name:123>`).
 * @throws {Error} When the bot is close to the emoji limit of Discord, or the emoji cannot be made.
 */
async function findOrCreate(request: ApplicationEmojiRequest): Promise<string> {
  const { client, name } = request;
  cache.owned ??= client.application.emojis.fetch();
  await cache.owned;

  const existing = client.application.emojis.cache.find(
    emoji => emoji.name === name,
  );
  if (existing) {
    return existing.toString();
  }

  if (client.application.emojis.cache.size >= MAX_APPLICATION_EMOJIS) {
    throw new Error(`The bot already has ${MAX_APPLICATION_EMOJIS} emojis`);
  }

  const created = await client.application.emojis.create({
    attachment: await toAttachment(request),
    name,
  });
  return created.toString();
}

/**
 * Starts making an emoji and remembers it, so other calls for the same name
 * wait for it instead of making it again. If it fails it is forgotten (and so
 * is the load of the bot's emojis), so the next call tries again.
 *
 * @param request - Client, emoji name, image and hosts it may come from.
 * @returns The emoji being made.
 */
function remember(request: ApplicationEmojiRequest): Promise<string> {
  const { name } = request;
  const pending = findOrCreate(request);
  cache.byName.set(name, pending);
  pending.catch((error: unknown) => {
    cache.byName.delete(name);
    delete cache.owned;
    logger.warn(
      `Emoji ${name} failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  });

  return pending;
}

/**
 * Gets an emoji of the bot made from an image on the web. It is created once,
 * the first time it is asked for, and reused afterwards. If anything fails it
 * resolves to `undefined` and the caller goes without the icon.
 *
 * @param request - Client, emoji name, image and hosts it may come from.
 * @returns The emoji text, or `undefined` when it is not available.
 */
export function getApplicationEmoji(
  request: ApplicationEmojiRequest,
): Promise<string | undefined> {
  const { name, imageUrl, hosts } = request;
  const cached = cache.byName.get(name);
  if (!cached && !isAllowedUrl({ url: imageUrl, hosts })) {
    logger.warn(`Emoji ${name} skipped: its image address is not allowed`);
    return Promise.resolve(undefined);
  }

  return (cached ?? remember(request)).catch(() => undefined);
}
