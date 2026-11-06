import { Resvg } from '@resvg/resvg-js';
import type { Client } from 'discord.js';
import { describeHttpError, http } from '../../helper/http';
import { logger } from '../../helper/logger';

/** The site draws its class icons in white; this color shows on dark and light themes. */
const ICON_COLOR = '#e67e22';
/** Width in pixels of the PNG uploaded to Discord. */
const ICON_SIZE_PX = 128;
const CLASS_ID = /class_(\d+)/;

/** Emojis being resolved (or already resolved), by emoji name. */
const emojiByName = new Map<string, Promise<string | undefined>>();
/** Loads the emojis the bot already owns, once. */
let ownedEmojis: Promise<unknown> | undefined;

/**
 * Turns the site's SVG class icon into a PNG, since Discord cannot show SVGs.
 *
 * @param svg - SVG text of the icon.
 * @returns The PNG file contents.
 */
const renderIcon = (svg: string): Buffer =>
  new Resvg(svg.replace(/fill="#fff(?:fff)?"/gi, `fill="${ICON_COLOR}"`), {
    fitTo: { mode: 'width', value: ICON_SIZE_PX },
  })
    .render()
    .asPng();

/**
 * Finds the emoji of a class among the bot's emojis, creating it the first time.
 *
 * @param client - The logged-in Discord client.
 * @param name - Emoji name (`bdo_class_5`).
 * @param svgUrl - Where the site serves the class icon.
 * @returns The emoji ready to use in a message (`<:bdo_class_5:123>`).
 */
async function findOrCreate(
  client: Client<true>,
  name: string,
  svgUrl: string,
): Promise<string> {
  ownedEmojis ??= client.application.emojis.fetch();
  await ownedEmojis;

  const existing = client.application.emojis.cache.find(
    emoji => emoji.name === name,
  );
  if (existing) return existing.toString();

  const { data: svg } = await http.get<string>(svgUrl);
  const created = await client.application.emojis.create({
    attachment: renderIcon(svg),
    name,
  });
  return created.toString();
}

/**
 * Gets the emoji that shows the icon of a Black Desert Online class.
 * It is created once per class as an emoji of the bot and reused afterwards.
 * If anything fails it resolves to `undefined` and the card goes without icon.
 *
 * @param client - The logged-in Discord client.
 * @param svgUrl - URL of the class icon on the official site.
 * @returns The emoji text, or `undefined` when it is not available.
 */
export function getClassEmoji(
  client: Client<true>,
  svgUrl: string,
): Promise<string | undefined> {
  const classId = CLASS_ID.exec(svgUrl)?.[1];
  if (!classId) return Promise.resolve(undefined);

  const name = `bdo_class_${classId}`;
  const cached = emojiByName.get(name);
  if (cached) return cached;

  const pending = findOrCreate(client, name, svgUrl).catch((error: unknown) => {
    // Try again next time instead of remembering the failure.
    emojiByName.delete(name);
    ownedEmojis = undefined;
    logger.warn(
      `BDO class emoji failed: ${error instanceof Error ? error.message : describeHttpError(error)}`,
    );
    return undefined;
  });
  emojiByName.set(name, pending);
  return pending;
}
