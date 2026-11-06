import type { Client } from 'discord.js';
import { logger } from './logger';

/** Emojis being resolved (or already resolved), by emoji name. */
const emojiByName = new Map<string, Promise<string | undefined>>();
/** Loads the emojis the bot already owns, once. */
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
  if (existing) return existing.toString();

  // discord.js downloads the image itself when it is given a URL.
  const created = await client.application.emojis.create({
    attachment: imageUrl,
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
 * @param imageUrl - Image the emoji is made from (PNG, JPG or GIF, under 256 KB).
 * @returns The emoji text, or `undefined` when it is not available.
 */
export function getApplicationEmoji(
  client: Client<true>,
  name: string,
  imageUrl: string,
): Promise<string | undefined> {
  const cached = emojiByName.get(name);
  if (cached) return cached;

  const pending = findOrCreate(client, name, imageUrl).catch(
    (error: unknown) => {
      // Try again next time instead of remembering the failure.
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
