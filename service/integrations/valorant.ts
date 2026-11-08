import { config } from '../helper/config';
import { NotFoundError, UserError } from '../helper/errors';
import { HttpError, http } from '../helper/http';
import { logger } from '../helper/logger';
import { callUpstream } from '../helper/upstream';
import type {
  HenrikAccount,
  HenrikMmr,
  HenrikResponse,
  RiotId,
  ValorantApiMap,
  ValorantPlayer,
  ValorantRecord,
} from './types/valorant.types';

const BASE_URL = 'https://api.henrikdev.xyz/valorant';
/** Public game assets (maps, ranks, player cards); needs no key. */
const ASSETS_URL = 'https://valorant-api.com/v1';
const PLATFORM = 'pc';
/** Tiers 0-2 are "unrated" / unused: Iron 1 is tier 3. */
const FIRST_RANKED_TIER = 3;

/**
 * HenrikDev 404 codes that mean the account is there but has no recent match
 * data (region or level cannot be worked out). See its "Error Codes" page.
 */
const NO_RECENT_DATA_CODES: ReadonlySet<number> = new Set([23, 24]);

/**
 * Reads the error code from a HenrikDev error body (`{"errors":[{"code":23,...}]}`).
 *
 * @param body - Start of the response body.
 * @returns The first error code, or `undefined` when the body is not as expected.
 */
function readErrorCode(body: string): number | undefined {
  try {
    const parsed = JSON.parse(body) as { errors?: { code?: unknown }[] };
    const code = parsed.errors?.[0]?.code;
    return typeof code === 'number' ? code : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Reads one HenrikDev endpoint.
 *
 * @param label - What was being done, for the log.
 * @param path - Endpoint path after `/valorant`, already URL-encoded.
 * @param apiKey - The HenrikDev API key.
 * @param onMissing - Called on a 404 with HenrikDev's error code, when it sends one.
 * @returns The payload, or `undefined` when the API answers 404.
 * @throws {UpstreamError} When the request fails for any other reason.
 */
async function getPayload<T>(
  label: string,
  path: string,
  apiKey: string,
  onMissing?: (code: number | undefined) => void,
): Promise<T | undefined> {
  return callUpstream(
    label,
    '🛠️ Valorant (HenrikDev) no me está respondiendo. Prueba de nuevo en unos minutos.',
    async () => {
      try {
        const { data } = await http.get<HenrikResponse<T>>(
          `${BASE_URL}${path}`,
          { headers: { authorization: apiKey } },
        );
        return data.data;
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) {
          // Not an error for the user, but worth knowing what the API said.
          logger.warn(`${label}: HenrikDev answered 404 ${error.body}`);
          onMissing?.(readErrorCode(error.body));
          return undefined;
        }
        throw error;
      }
    },
  );
}

/**
 * Searches a player by Riot ID and returns their account and competitive rank.
 *
 * @param riotId - The player's Riot ID.
 * @returns The player.
 * @throws {UserError} When the HenrikDev key is not configured.
 * @throws {NotFoundError} When the account does not exist.
 */
export async function getPlayer({
  name,
  tag,
}: RiotId): Promise<ValorantPlayer> {
  const apiKey = config.HENRIKDEV_API_KEY;
  if (!apiKey) {
    throw new UserError(
      '⚙️ El comando de Valorant no está configurado (falta la API key de HenrikDev). Avísale al dueño del bot.',
    );
  }

  const ref = `${encodeURIComponent(name)}/${encodeURIComponent(tag)}`;

  // Why HenrikDev answered 404 (set only when it did).
  const missing: { code?: number } = {};
  const account = await getPayload<HenrikAccount>(
    'Valorant account',
    `/v2/account/${ref}`,
    apiKey,
    code => {
      missing.code = code;
    },
  );

  if (!account) {
    if (missing.code !== undefined && NO_RECENT_DATA_CODES.has(missing.code)) {
      throw new NotFoundError(
        `🕵️ La cuenta **${name}#${tag}** existe, pero HenrikDev no tiene partidas recientes suyas para sacar nivel y rank. Juega una partida (un deathmatch sirve) y prueba de nuevo en unos minutos.`,
        'waiting patiently',
      );
    }

    throw new NotFoundError(
      `🔍 No encontré a **${name}#${tag}**. Revisa que el nombre y el tag estén exactos, tal como salen en el juego.`,
      'where did he go',
    );
  }

  // The rank lives in the account's region. A 404 here only means "no ranked data yet".
  const mmr = await getPayload<HenrikMmr>(
    'Valorant mmr',
    `/v3/mmr/${encodeURIComponent(account.region)}/${PLATFORM}/${ref}`,
    apiKey,
  );

  return toValorantPlayer(account, mmr);
}

/**
 * Adds up the wins and games of every season the player has played.
 *
 * @param mmr - The competitive data, `undefined` when HenrikDev has none.
 * @returns The record, or `undefined` when the player has no competitive game.
 */
function sumRecord(mmr: HenrikMmr | undefined): ValorantRecord | undefined {
  const seasons = mmr?.seasonal ?? [];
  const games = seasons.reduce((sum, season) => sum + season.games, 0);
  if (games === 0) return undefined;

  const wins = seasons.reduce((sum, season) => sum + season.wins, 0);
  return { wins, losses: games - wins };
}

/**
 * Lists the screenshots of the maps played in competitive.
 *
 * @returns One wide screenshot (1920x1080) per competitive map.
 * @throws {UpstreamError} When valorant-api.com does not answer.
 */
export async function getMapSplashes(): Promise<string[]> {
  const maps = await callUpstream(
    'Valorant maps',
    '🛠️ valorant-api.com no me está respondiendo. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<HenrikResponse<ValorantApiMap[]>>(
        `${ASSETS_URL}/maps`,
      );
      return data.data;
    },
  );

  return maps.flatMap(map =>
    map.tacticalDescription !== null && map.splash !== null ? [map.splash] : [],
  );
}

/**
 * Downloads a picture of valorant-api.com.
 *
 * @param url - Address of the picture.
 * @returns The picture as it is served.
 * @throws {UpstreamError} When it cannot be downloaded.
 */
export const downloadImage = (url: string): Promise<Buffer> =>
  callUpstream(
    'Valorant image',
    '🛠️ valorant-api.com no me está respondiendo. Prueba de nuevo en unos minutos.',
    () => http.getBuffer(url),
  );

/**
 * Joins the account and the rank into our own shape.
 *
 * @param account - The account as HenrikDev describes it.
 * @param mmr - The competitive data, `undefined` when HenrikDev has none.
 * @returns The same player in our own shape.
 */
function toValorantPlayer(
  account: HenrikAccount,
  mmr: HenrikMmr | undefined,
): ValorantPlayer {
  const current = mmr?.current;
  const isRanked = !!current && current.tier.id >= FIRST_RANKED_TIER;
  const leaderboardRank = current?.leaderboard_placement?.rank;

  return {
    name: account.name,
    tag: account.tag,
    region: account.region,
    level: account.account_level,
    cardId: account.card,
    isRanked,
    rank: isRanked ? current.tier.name : 'Unrated',
    tierId: isRanked ? current.tier.id : 0,
    rr: current?.rr ?? 0,
    gamesNeeded: current?.games_needed_for_rating ?? 0,
    leaderboardRank:
      leaderboardRank !== undefined && leaderboardRank > 0
        ? leaderboardRank
        : undefined,
    shields: current?.rank_protection_shields ?? 0,
    record: sumRecord(mmr),
    peakRank: mmr?.peak?.tier.name,
    peakSeason: mmr?.peak?.season.short,
  };
}
