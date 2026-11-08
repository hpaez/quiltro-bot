import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Client } from 'discord.js';
import { logger } from '../../helper/logger';
import { findTerritory } from './bdo-territories';

/** Image formats accepted for the emblems, in the order they are looked for. */
const EXTENSIONS = ['png', 'jpg', 'webp'] as const;
/** Folder with the emblems (`assets/territories`), relative to where the bot runs. */
const EMBLEMS_DIR = path.join(process.cwd(), 'assets', 'territories');

/** Emojis being resolved (or already resolved), by emoji name. */
const emojiByName = new Map<string, Promise<string | undefined>>();
/** Loads the emojis the bot already owns, once. */
let ownedEmojis: Promise<unknown> | undefined;

/**
 * Reads the emblem of a territory from the project's `assets` folder.
 *
 * @param slug - Short name of the territory.
 * @returns The image file contents, or `undefined` when there is no file for it.
 */
async function readEmblem(slug: string): Promise<Buffer | undefined> {
  const attempts = await Promise.allSettled(
    EXTENSIONS.map(extension =>
      readFile(path.join(EMBLEMS_DIR, `${slug}.${extension}`)),
    ),
  );
  // Settled in the same order as EXTENSIONS: the first format that exists wins.
  for (const attempt of attempts) {
    if (attempt.status === 'fulfilled') return attempt.value;
  }
  return undefined;
}

/**
 * Finds the emoji of a territory among the bot's emojis, creating it the first time.
 *
 * @param client - The logged-in Discord client.
 * @param slug - Short name of the territory.
 * @returns The emoji ready to use in a message, or `undefined` when there is no emblem file.
 */
async function findOrCreate(
  client: Client<true>,
  slug: string,
): Promise<string | undefined> {
  const name = `bdo_territory_${slug}`;
  ownedEmojis ??= client.application.emojis.fetch();
  await ownedEmojis;

  const existing = client.application.emojis.cache.find(
    emoji => emoji.name === name,
  );
  if (existing) return existing.toString();

  const emblem = await readEmblem(slug);
  if (!emblem) return undefined;

  const created = await client.application.emojis.create({
    attachment: emblem,
    name,
  });
  return created.toString();
}

/**
 * Gets the emoji that shows the emblem of the territory a guild occupies.
 * It is created once per territory as an emoji of the bot and reused afterwards.
 * If the territory is unknown, has no emblem file or anything fails, it resolves
 * to `undefined` and the card goes without icon.
 *
 * @param client - The logged-in Discord client.
 * @param occupation - Territory text as the site writes it (`Valencia`).
 * @returns The emoji text, or `undefined` when it is not available.
 */
export function getTerritoryEmoji(
  client: Client<true>,
  occupation: string,
): Promise<string | undefined> {
  const territory = findTerritory(occupation);
  if (!territory) return Promise.resolve(undefined);

  const cached = emojiByName.get(territory.slug);
  if (cached) return cached;

  const pending = findOrCreate(client, territory.slug).catch(
    (error: unknown) => {
      // Try again next time instead of remembering the failure.
      emojiByName.delete(territory.slug);
      ownedEmojis = undefined;
      logger.warn(
        `BDO territory emoji failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return undefined;
    },
  );
  emojiByName.set(territory.slug, pending);
  return pending;
}
