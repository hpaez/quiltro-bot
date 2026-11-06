import { cached } from '../helper/cache';
import { orNothing } from '../helper/optional';
import { getGame } from '../integrations/steam';

const TTL_MS = 24 * 60 * 60 * 1000;
/** Longest we wait for Steam: the banner is decoration. */
const TIMEOUT_MS = 3000;

/**
 * Gets the banner of a game from its Steam store page, kept for a day. It is
 * only decoration, so any failure or delay just means the reply goes without it
 * (a slow answer still gets kept for the next time).
 *
 * @param appId - Steam app id of the game.
 * @returns The banner URL, or `undefined` when it is not available.
 */
export async function getSteamBanner(
  appId: string,
): Promise<string | undefined> {
  const game = await orNothing(
    cached(`steam-banner:${appId}`, TTL_MS, () => getGame(appId)),
    TIMEOUT_MS,
  );

  return game?.headerImage;
}
