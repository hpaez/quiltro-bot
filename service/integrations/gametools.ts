import { cached } from '../helper/cache';
import { NotFoundError } from '../helper/errors';
import { HttpError, http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { RequestOptions } from '../helper/types/http.types';
import type {
  BattlefieldGear,
  BattlefieldLookup,
  BattlefieldPlatoon,
  BattlefieldPlayer,
  BattlefieldServer,
  BattlefieldStatus,
  GametoolsBanCheck,
  GametoolsPlatoonDetail,
  GametoolsPlatoonSearch,
  GametoolsRegion,
  GametoolsServers,
  GametoolsStats,
  GametoolsStatus,
} from './types/gametools.types';
import { BattlefieldGame } from './types/gametools.types';
import type { MessageKey } from '../i18n/types/i18n.types';
import { t } from '../i18n/i18n';

const BASE_URL = 'https://api.gametools.network';
const STATS_TTL_MS = 10 * 60 * 1000;
const LIVE_TTL_MS = 2 * 60 * 1000;
const PLATOON_TTL_MS = 30 * 60 * 1000;
const TOP_GEAR = 5;
const TOP_SERVERS = 8;
const TOP_MAPS = 5;
const MAX_OTHER_PLATOONS = 5;
const TOTAL_REGION = 'ALL';
const EVERY_CLASS = 'all';
const UNAVAILABLE: MessageKey = 'errors.gametools.unavailable';

const PLATFORM = 'pc';

const NEW_GAMES: ReadonlySet<BattlefieldGame> = new Set([BattlefieldGame.Bf6]);

const STATUS_PARAMS: Partial<
  Record<BattlefieldGame, RequestOptions['params']>
> = {
  bf1: { platform: PLATFORM },
  bfv: { platform: PLATFORM },
  bf4: { platform: PLATFORM },
};

/**
 * Reads one gametools.network endpoint.
 *
 * @param label - What was being done, for the log.
 * @param path - Endpoint path, with its trailing slash.
 * @param params - Query string parameters.
 * @returns The payload, or `undefined` when the API answers 404.
 * @throws {UpstreamError} When the request fails for any other reason.
 */
const getPayload = <T>(
  label: string,
  path: string,
  params: RequestOptions['params'],
): Promise<T | undefined> =>
  callUpstream(label, UNAVAILABLE, async () => {
    try {
      const { data } = await http.get<T>(`${BASE_URL}${path}`, { params });
      return data;
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        return undefined;
      }
      throw error;
    }
  });

/**
 * Keeps the entries with the most kills, best first, leaving out the ones never used.
 *
 * @param gear - Every weapon or vehicle, already in our shape.
 * @returns The best {@link TOP_GEAR} of them.
 */
const pickTop = (gear: BattlefieldGear[]): BattlefieldGear[] =>
  gear
    .filter(item => item.kills > 0)
    .sort((a, b) => b.kills - a.kills)
    .slice(0, TOP_GEAR);

/**
 * Turns the gametools.network stats into our own shape, keeping only what the
 * embeds show (the full answer is about 100 KB).
 *
 * @param stats - The stats as gametools.network sends them.
 * @returns The same player in our own shape.
 */
function toBattlefieldPlayer(stats: GametoolsStats): BattlefieldPlayer {
  const { tag, name: platoonName } = stats.activePlatoon ?? {};
  const platoonTag = tag && platoonName ? tag : undefined;
  const bestClass =
    typeof stats.bestClass === 'string' &&
    stats.bestClass.toLowerCase() !== EVERY_CLASS
      ? stats.bestClass
      : undefined;

  return {
    name: stats.userName,
    avatar: stats.avatar === '' ? undefined : stats.avatar,
    rank: stats.rank,
    rankIcon: stats.rankImg,
    kills: stats.kills,
    deaths: stats.deaths,
    killDeath: stats.killDeath,
    killsPerMinute: stats.killsPerMinute,
    scorePerMinute: stats.scorePerMinute,
    damagePerMinute: stats.damagePerMinute,
    wins: stats.wins,
    losses: stats.loses,
    winPercent: stats.winPercent,
    accuracy: stats.accuracy,
    headshots: stats.headshots,
    secondsPlayed: stats.secondsPlayed,
    matches: stats.matchesPlayed,
    bestClass,
    revives: stats.revives,
    longestHeadShot: stats.longestHeadShot,
    highestKillStreak: stats.highestKillStreak,
    platoon: platoonTag ? `[${platoonTag}] ${platoonName}` : undefined,
    platoonTag,
    weapons: pickTop(
      (stats.weapons ?? []).map(weapon => ({
        name: weapon.weaponName ?? weapon.name ?? '?',
        type: weapon.type,
        image: weapon.image === '' ? undefined : weapon.image,
        kills: weapon.kills,
        killsPerMinute: weapon.killsPerMinute,
        accuracy: weapon.accuracy,
        headshots: weapon.headshots,
      })),
    ),
    vehicles: pickTop(
      (stats.vehicles ?? []).map(vehicle => ({
        name: vehicle.vehicleName ?? vehicle.name ?? '?',
        type: vehicle.type,
        image: vehicle.image === '' ? undefined : vehicle.image,
        kills: vehicle.kills,
        killsPerMinute: vehicle.killsPerMinute,
        destroyed: vehicle.destroyed,
      })),
    ),
    classes: (stats.classes ?? [])
      .filter(
        item =>
          item.secondsPlayed > 0 &&
          item.className.toLowerCase() !== EVERY_CLASS,
      )
      .sort((a, b) => b.secondsPlayed - a.secondsPlayed)
      .map(item => ({
        name: item.className,
        image: item.image === '' ? undefined : item.image,
        score: item.score,
        kills: item.kills,
        killsPerMinute: item.kpm,
        secondsPlayed: item.secondsPlayed,
      })),
    progress: stats.progress ?? [],
  };
}

/**
 * Reads the PC stats of a player. BF6 only has the `stats` endpoint.
 *
 * @param lookup - Who to look up, and in which game.
 * @returns The stats, or `undefined` when the player does not exist.
 * @throws {UpstreamError} When the request fails for any other reason.
 */
function fetchStats({
  name,
  game,
}: BattlefieldLookup): Promise<GametoolsStats | undefined> {
  return getPayload<GametoolsStats>(
    'Battlefield stats',
    `/${game}/${NEW_GAMES.has(game) ? 'stats' : 'all'}/`,
    {
      name,
      platform: PLATFORM,
      /* eslint-disable camelcase */
      format_values: false,
      skip_battlelog: false,
      /* eslint-enable camelcase */
      lang: 'en-us',
    },
  );
}

/**
 * Searches a Battlefield player on PC by EA account name. The answer is remembered
 * for a while because gametools.network is slow and the stats change little.
 *
 * @param lookup - Who to look up, and in which game.
 * @returns The player.
 * @throws {NotFoundError} When the player does not exist in that game, or never played it.
 * @throws {UpstreamError} When gametools.network does not answer.
 */
export async function getBattlefieldStats(
  lookup: BattlefieldLookup,
): Promise<BattlefieldPlayer> {
  const key = `battlefield:${lookup.game}:${lookup.name.toLowerCase()}`;
  const player = await cached(key, STATS_TTL_MS, async () => {
    const stats = await fetchStats(lookup);
    return stats ? toBattlefieldPlayer(stats) : undefined;
  });

  if (!player) {
    throw new NotFoundError(
      t({
        id: 'errors.gametools.playerNotFound',
        params: { name: lookup.name },
      }),
      'where did he go',
    );
  }
  if (player.secondsPlayed === 0) {
    throw new NotFoundError(
      t({ id: 'errors.gametools.noMatches', params: { name: player.name } }),
      'nothing to see here',
    );
  }

  return player;
}

/**
 * Searches the PC servers of a game by name, busiest first.
 *
 * @param game - Game whose servers are wanted.
 * @param query - Part of the server name.
 * @returns Up to {@link TOP_SERVERS} servers (empty when none matches).
 * @throws {UpstreamError} When gametools.network does not answer.
 */
export function getBattlefieldServers(
  game: BattlefieldGame,
  query: string,
): Promise<BattlefieldServer[]> {
  return cached(
    `battlefield-servers:${game}:${query.toLowerCase()}`,
    LIVE_TTL_MS,
    async () => {
      const data = await getPayload<GametoolsServers>(
        'Battlefield servers',
        `/${game}/servers/`,
        {
          name: query,
          platform: PLATFORM,
          region: 'all',
          limit: TOP_SERVERS,
          lang: 'en-us',
        },
      );

      return (data?.servers ?? [])
        .map(server => ({
          name: server.prefix ?? server.server ?? '?',
          players: server.playerAmount,
          maxPlayers: server.maxPlayers,
          queue: server.inQue ?? server.inQueue ?? 0,
          map: server.currentMap ?? server.map ?? '?',
          mode: server.mode,
          region: server.region,
          image: server.url,
        }))
        .sort((a, b) => b.players - a.players)
        .slice(0, TOP_SERVERS);
    },
  );
}

/**
 * Reads the status of a game: the total, each region and the busiest maps.
 *
 * @param regions - The regions as the API sends them, by code.
 * @returns The status in our own shape.
 */
function fromRegionStatus(
  regions: Record<string, GametoolsRegion>,
): BattlefieldStatus {
  const total = regions[TOTAL_REGION];

  return {
    servers: total?.amounts.serverAmount ?? 0,
    players: total?.amounts.soldierAmount ?? 0,
    queue: total?.amounts.queueAmount,
    regions: Object.values(regions)
      .filter(region => region.region !== TOTAL_REGION)
      .map(region => ({
        code: region.region,
        name: region.regionName,
        servers: region.amounts.serverAmount,
        players: region.amounts.soldierAmount,
      }))
      .filter(region => region.players > 0 || region.servers > 0)
      .sort((a, b) => b.players - a.players || b.servers - a.servers),
    maps: Object.entries(total?.mapPlayers ?? {})
      .map(([name, players]) => ({ name: name.trim(), players }))
      .filter(map => map.players > 0)
      .sort((a, b) => b.players - a.players)
      .slice(0, TOP_MAPS),
  };
}

/**
 * Counts the servers and players online in a game right now (PC for BF1, BFV and BF4).
 *
 * @param game - Game to count.
 * @returns The status.
 * @throws {UpstreamError} When gametools.network does not answer.
 */
export function getBattlefieldStatus(
  game: BattlefieldGame,
): Promise<BattlefieldStatus> {
  return cached(`battlefield-status:${game}`, LIVE_TTL_MS, async () => {
    const data = await getPayload<GametoolsStatus>(
      'Battlefield status',
      `/${game}/status/`,
      STATUS_PARAMS[game],
    );
    return fromRegionStatus(data?.regions ?? {});
  });
}

/**
 * Searches a platoon by name and reads the first one found.
 *
 * @param query - Part of the platoon name.
 * @returns The platoon, with the other matches.
 * @throws {NotFoundError} When no platoon matches.
 * @throws {UpstreamError} When gametools.network does not answer.
 */
export async function getBattlefieldPlatoon(
  query: string,
): Promise<BattlefieldPlatoon> {
  const platoon = await cached(
    `battlefield-platoon:${query.toLowerCase()}`,
    PLATOON_TTL_MS,
    async () => {
      const search = await getPayload<GametoolsPlatoonSearch>(
        'Battlefield platoon search',
        '/bfglobal/platoons/',
        { name: query, platform: PLATFORM, lang: 'en-us' },
      );
      const [first, ...others] = search?.platoons ?? [];
      if (!first) {
        return undefined;
      }

      const detail = await getPayload<GametoolsPlatoonDetail>(
        'Battlefield platoon',
        '/bfglobal/detailedplatoon/',
        { id: first.id, platform: PLATFORM, lang: 'en-us' },
      );

      return {
        tag: detail?.tag ?? first.tag,
        name: detail?.name ?? first.name,
        description: detail?.description ?? '',
        size: detail?.currentSize ?? first.currentSize,
        emblem: detail?.emblem ?? undefined,
        members: (detail?.members ?? []).map(member => ({
          name: member.name,
          role: member.role,
        })),
        others: others.slice(0, MAX_OTHER_PLATOONS).map(other => ({
          tag: other.tag,
          name: other.name,
          size: other.currentSize,
        })),
      };
    },
  );

  if (!platoon) {
    throw new NotFoundError(
      t({ id: 'errors.gametools.platoonNotFound', params: { name: query } }),
      'where did he go',
    );
  }

  return platoon;
}

/**
 * Asks BFBan (through gametools.network) whether a player is a confirmed cheater.
 *
 * @param name - EA account name.
 * @returns `true` when BFBan confirmed them as a cheater.
 * @throws {UpstreamError} When gametools.network does not answer.
 */
export async function isBannedOnBfban(name: string): Promise<boolean> {
  const data = await getPayload<GametoolsBanCheck>(
    'BFBan check',
    '/bfban/checkban/',
    { names: name },
  );

  return data?.names[name.toLowerCase()]?.hacker ?? false;
}
