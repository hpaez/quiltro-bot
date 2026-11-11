import { Resvg } from '@resvg/resvg-js';
import type { Client } from 'discord.js';
import { http } from './http';
import { logger } from './logger';

const SVG = /\.svg(?:\?|$)/i;
const SVG_EMOJI_SIZE_PX = 128;

/**
 * Prepares the image of a new emoji. Discord downloads PNG, JPG and GIF by
 * itself, but does not take SVGs: those are downloaded here and drawn as PNG.
 *
 * @param imageUrl - Image the emoji is made from.
 * @returns The same URL, or the PNG drawn from the SVG.
 */
async function toAttachment(imageUrl: string): Promise<string | Buffer> {
  if (!SVG.test(imageUrl)) {
    return imageUrl;
  }

  const { data: svg } = await http.get<string>(imageUrl);
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: SVG_EMOJI_SIZE_PX },
  })
    .render()
    .asPng();
}

const emojiByName = new Map<string, Promise<string | undefined>>();
let ownedEmojis: Promise<unknown> | undefined;

/**
 * Finds an emoji among the bot's emojis, creating it the first time.
 *
 * @param client - The logged-in Discord client.
 * @param name - Emoji name (2-32 letters, numbers or underscores).
 * @param imageUrl - Image the emoji is made from, when it does not exist yet.
 * @returns The emoji ready to use in a message (`<:name:123>`).
 */
async function findOrCreate(
  client: Client<true>,
  name: string,
  imageUrl: string,
): Promise<string> {
  ownedEmojis ??= client.application.emojis.fetch();
  await ownedEmojis;

  const existing = client.application.emojis.cache.find(
    emoji => emoji.name === name,
  );
  if (existing) {
    return existing.toString();
  }

  const created = await client.application.emojis.create({
    attachment: await toAttachment(imageUrl),
    name,
  });
  return created.toString();
}

/**
 * Gets an emoji of the bot made from an image on the web. It is created once,
 * the first time it is asked for, and reused afterwards. If anything fails it
 * resolves to `undefined` and the caller goes without the icon.
 *
 * @param client - The logged-in Discord client.
 * @param name - Emoji name, unique per image (`valorant_rank_27`).
 * @param imageUrl - Image the emoji is made from (PNG, JPG or GIF under 256 KB, or an SVG).
 * @returns The emoji text, or `undefined` when it is not available.
 */
export function getApplicationEmoji(
  client: Client<true>,
  name: string,
  imageUrl: string,
): Promise<string | undefined> {
  const cached = emojiByName.get(name);
  if (cached) {
    return cached;
  }

  const pending = findOrCreate(client, name, imageUrl).catch(
    (error: unknown) => {
      emojiByName.delete(name);
      ownedEmojis = undefined;
      logger.warn(
        `Emoji ${name} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return undefined;
    },
  );
  emojiByName.set(name, pending);
  return pending;
}
