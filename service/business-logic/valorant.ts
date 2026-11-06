import { UserError } from '../helper/errors';
import { getPlayer } from '../integrations/valorant';
import type { RiotId } from '../integrations/valorant/types';
import type { ValorantPlayerEmbedData } from './embed.types';

const NOT_AVAILABLE = 'N/D';
const CARD_URL = 'https://media.valorant-api.com/playercards';
const PROFILE_URL = 'https://tracker.gg/valorant/profile/riot';

/**
 * Splits `Name#Tag` into its two parts. The tag is what follows the last `#`
 * because game names may contain spaces.
 *
 * @param query - What the user typed.
 * @returns The Riot ID.
 * @throws {UserError} When the text is not shaped like `Name#Tag`.
 */
export function parseRiotId(query: string): RiotId {
  const separator = query.lastIndexOf('#');
  const name = query.slice(0, separator).trim();
  const tag = query.slice(separator + 1).trim();

  if (separator === -1 || !name || !tag) {
    throw new UserError(
      '✍️ Escribe el Riot ID completo, con su tag: **Nombre#TAG** (por ejemplo, Jett#LAS).',
      'typing keyboard',
    );
  }

  return { name, tag };
}

/**
 * Formats the RR gained or lost in the last game (`+15 RR`).
 *
 * @param change - RR gained (positive) or lost (negative).
 * @returns The change with its sign.
 */
const formatChange = (change: number): string =>
  `${change > 0 ? '+' : ''}${change} RR`;

/**
 * Gets a Valorant player by Riot ID.
 * Throws a UserError / NotFoundError / UpstreamError when it cannot be fetched.
 *
 * @param query - Riot ID typed by the user (`Name#Tag`).
 * @returns The player, formatted for the embed.
 */
export async function getValorantPlayer(
  query: string,
): Promise<ValorantPlayerEmbedData> {
  const player = await getPlayer(parseRiotId(query));

  return {
    title: `${player.name}#${player.tag}`,
    level: String(player.level),
    region: player.region.toUpperCase(),
    rank: player.isRanked
      ? `${player.rank} · ${player.rr} RR`
      : player.gamesNeeded > 0
        ? `Sin rango (faltan ${player.gamesNeeded} partidas)`
        : 'Sin rango',
    lastChange: player.isRanked
      ? formatChange(player.lastChange)
      : NOT_AVAILABLE,
    peak: player.peakRank
      ? `${player.peakRank}${player.peakSeason ? ` (${player.peakSeason})` : ''}`
      : NOT_AVAILABLE,
    card: `${CARD_URL}/${player.cardId}/displayicon.png`,
    website: `${PROFILE_URL}/${encodeURIComponent(`${player.name}#${player.tag}`)}/overview`,
  };
}
