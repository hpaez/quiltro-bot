import { config } from '../helper/config';
import { UserError } from '../helper/errors';
import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { HttpError, http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type {
  FaceitMapStats,
  FaceitPlayer,
  FaceitStats,
} from './types/faceit.types';
import type { MessageKey } from '../i18n/types/i18n.types';
import { currentApiLanguage, t } from '../i18n/i18n';

const API_URL = 'https://open.faceit.com/data/v4';
const GAME = 'cs2';
const CACHE_TTL_MS = 5 * 60_000;
const NOT_CONFIGURED: MessageKey = 'errors.faceit.notConfigured';
const UNAVAILABLE: MessageKey = 'errors.faceit.unavailable';

/**
 * Reads the FACEIT key of the bot.
 *
 * @returns The key.
 * @throws {UserError} When it is not configured.
 */
function requireKey(): string {
  const key = config.FACEIT_API_KEY;
  if (!key) {
    throw new UserError(t({ id: NOT_CONFIGURED }));
  }
  return key;
}

/**
 * Asks the FACEIT Data API for something.
 *
 * @param path - Path of the resource.
 * @param params - Query string parameters.
 * @returns The answer, or `undefined` when FACEIT says it does not exist (404).
 * @throws {Error} When the request fails for another reason.
 */
async function faceitGet(
  path: string,
  params?: Record<string, string>,
): Promise<unknown> {
  try {
    const { data } = await http.get<unknown>(`${API_URL}${path}`, {
      params,
      headers: { authorization: `Bearer ${requireKey()}` },
    });
    return data;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Turns a player of FACEIT into ours.
 *
 * @param raw - The player as FACEIT sends it.
 * @returns The player, or `undefined` when it has no id or nickname.
 */
export function parsePlayer(raw: unknown): FaceitPlayer | undefined {
  const id = stringOf(dig(raw, 'player_id'));
  const nickname = stringOf(dig(raw, 'nickname'));
  if (!id || !nickname) {
    return undefined;
  }

  const url =
    stringOf(dig(raw, 'faceit_url'))?.replace(
      '{lang}',
      currentApiLanguage().short,
    ) ??
    `https://www.faceit.com/${currentApiLanguage().short}/players/${encodeURIComponent(nickname)}`;

  return {
    id,
    nickname,
    avatar: stringOf(dig(raw, 'avatar')),
    country: stringOf(dig(raw, 'country'))?.toLowerCase(),
    url,
    level: numberOf(dig(raw, 'games', GAME, 'skill_level')),
    elo: numberOf(dig(raw, 'games', GAME, 'faceit_elo')),
    region: stringOf(dig(raw, 'games', GAME, 'region')),
  };
}

/**
 * Reads a number FACEIT may send as text (`"1.12"`) or as a number.
 *
 * @param value - Anything.
 * @returns The number, or `undefined` when it is not one.
 */
function readNumber(value: unknown): number | undefined {
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return numberOf(value);
}

/**
 * Reads the numbers of one map.
 *
 * @param segment - A segment of the statistics.
 * @returns The map, or `undefined` when the segment is not a map or has no matches.
 */
function parseMap(segment: unknown): FaceitMapStats | undefined {
  const map = stringOf(dig(segment, 'label'));
  const matches = readNumber(dig(segment, 'stats', 'Matches'));
  if (stringOf(dig(segment, 'type')) !== 'Map' || !map || !matches) {
    return undefined;
  }
  return {
    map,
    matches,
    winRate: readNumber(dig(segment, 'stats', 'Win Rate %')),
    kd: readNumber(dig(segment, 'stats', 'Average K/D Ratio')),
  };
}

/**
 * Turns the statistics of FACEIT into ours.
 *
 * @param raw - The statistics as FACEIT sends them.
 * @returns The statistics.
 */
export function parseStats(raw: unknown): FaceitStats {
  const lifetime = dig(raw, 'lifetime');
  const recent = dig(lifetime, 'Recent Results');
  const segments = dig(raw, 'segments');
  const read = (key: string): number | undefined =>
    readNumber(dig(lifetime, key));

  return {
    matches: read('Matches'),
    winRate: read('Win Rate %'),
    kd: read('Average K/D Ratio'),
    headshots: read('Average Headshots %'),
    longestStreak: read('Longest Win Streak'),
    recentResults: Array.isArray(recent)
      ? (recent as unknown[]).map(result => String(result) === '1')
      : [],
    maps: Array.isArray(segments)
      ? (segments as unknown[]).flatMap(segment => parseMap(segment) ?? [])
      : [],
  };
}

/**
 * Looks a player up in FACEIT.
 *
 * @param key - Name of the cached value.
 * @param params - What to search by.
 * @returns The player, or `undefined` when FACEIT does not know it.
 */
function findPlayer(
  key: string,
  params: Record<string, string>,
): Promise<FaceitPlayer | undefined> {
  requireKey();
  return cachedUpstream(
    `faceit:player:${currentApiLanguage().short}:${key}`,
    CACHE_TTL_MS,
    'FACEIT player',
    UNAVAILABLE,
    async () => {
      const raw = await faceitGet('/players', params);
      return isRecord(raw) ? parsePlayer(raw) : undefined;
    },
  );
}

/**
 * Finds a FACEIT player by nickname.
 *
 * @param nickname - Nickname in FACEIT (FACEIT tells upper and lower case apart).
 * @returns The player, or `undefined` when FACEIT does not know it.
 * @throws {UserError} When the FACEIT key is not configured.
 * @throws {UpstreamError} When FACEIT fails.
 */
export const findFaceitPlayerByNickname = (
  nickname: string,
): Promise<FaceitPlayer | undefined> =>
  findPlayer(`nickname:${nickname}`, { nickname });

/**
 * Finds the FACEIT player that has a Steam account linked for CS2.
 *
 * @param steamId - SteamID64 of the account.
 * @returns The player, or `undefined` when nobody in FACEIT has that account.
 * @throws {UserError} When the FACEIT key is not configured.
 * @throws {UpstreamError} When FACEIT fails.
 */
export const findFaceitPlayerBySteamId = (
  steamId: string,
): Promise<FaceitPlayer | undefined> =>
  // eslint-disable-next-line camelcase
  findPlayer(`steam:${steamId}`, { game: GAME, game_player_id: steamId });

/**
 * Gets the lifetime statistics of a player in CS2.
 *
 * @param playerId - Id of the player in FACEIT.
 * @returns The statistics, or `undefined` when the player has none in CS2.
 * @throws {UserError} When the FACEIT key is not configured.
 * @throws {UpstreamError} When FACEIT fails.
 */
export function getFaceitStats(
  playerId: string,
): Promise<FaceitStats | undefined> {
  requireKey();

  return cachedUpstream(
    `faceit:stats:${playerId}`,
    CACHE_TTL_MS,
    'FACEIT stats',
    UNAVAILABLE,
    async () => {
      const raw = await faceitGet(
        `/players/${encodeURIComponent(playerId)}/stats/${GAME}`,
      );

      return isRecord(raw) ? parseStats(raw) : undefined;
    },
  );
}
