import { searchPlayer } from '../integrations/black-desert-online/black-desert-online';
import type { SearchMethod } from '../integrations/black-desert-online/black-desert-online.types';
import type { BdoPlayerEmbedData } from './embed.types';

/**
 * Gets a Black Desert Online player.
 * Throws a NotFoundError / UpstreamError when the player cannot be fetched.
 *
 * @param playerName - Family or character name to search.
 * @param method - Whether `playerName` is a family or a character name.
 * @returns The player, formatted for the embed.
 */
export async function getBdoPlayer(
  playerName: string,
  method: SearchMethod,
): Promise<BdoPlayerEmbedData> {
  const player = await searchPlayer(playerName, method);

  return { ...player, guildName: player.guildName || 'Sin guild' };
}
