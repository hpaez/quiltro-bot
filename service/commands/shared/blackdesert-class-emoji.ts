import { Resvg } from '@resvg/resvg-js';
import type { Client } from 'discord.js';
import { describeHttpError, http } from '../../helper/http';
import { logger } from '../../helper/logger';
import type { EmojiCache } from '../../helper/types/application-emoji.types';
import { isAllowedUrl } from '../../helper/url';
import type { ClassEmojiRequest } from '../types/blackdesert.types';

const ICON_COLOR = '#e67e22';
const ICON_SIZE_PX = 128;
const CLASS_ID = /class_(\d+)/;
const ICON_HOSTS = ['playblackdesert.com', 'pearlcdn.com'];
const MAX_ICON_BYTES = 1024 * 1024;

const cache: EmojiCache = { byName: new Map() };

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
 * @param request - Client, emoji name and where the site serves the icon.
 * @returns The emoji ready to use in a message (`<:bdo_class_5:123>`).
 */
async function findOrCreate({
  client,
  name,
  svgUrl,
}: ClassEmojiRequest): Promise<string> {
  cache.owned ??= client.application.emojis.fetch();
  await cache.owned;

  const existing = client.application.emojis.cache.find(
    emoji => emoji.name === name,
  );
  if (existing) {
    return existing.toString();
  }

  const svg = await http.getBuffer(svgUrl, {
    hosts: ICON_HOSTS,
    maxBytes: MAX_ICON_BYTES,
  });
  const created = await client.application.emojis.create({
    attachment: renderIcon(svg.toString('utf8')),
    name,
  });
  return created.toString();
}

/**
 * Starts making the emoji of a class and remembers it, so other calls wait
 * for it. If it fails it is forgotten, so the next call tries again.
 *
 * @param request - Client, emoji name and where the site serves the icon.
 * @returns The emoji being made.
 */
function remember(request: ClassEmojiRequest): Promise<string> {
  const pending = findOrCreate(request);
  cache.byName.set(request.name, pending);
  pending.catch((error: unknown) => {
    cache.byName.delete(request.name);
    delete cache.owned;
    logger.warn(
      `Black Desert class emoji failed: ${error instanceof Error ? error.message : describeHttpError(error)}`,
    );
  });

  return pending;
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
  const classId = isAllowedUrl({ url: svgUrl, hosts: ICON_HOSTS })
    ? CLASS_ID.exec(svgUrl)?.[1]
    : undefined;
  if (!classId) {
    return Promise.resolve(undefined);
  }

  const name = `bdo_class_${classId}`;
  return (cache.byName.get(name) ?? remember({ client, name, svgUrl })).catch(
    () => undefined,
  );
}
