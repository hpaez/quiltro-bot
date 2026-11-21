import { dig, numberOf, stringOf } from '../helper/guards';
import { HttpError, http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { WowRegion } from './types/battlenet.types';
import type {
  RaiderIoProfile,
  RaiderIoRaid,
  RaiderIoRaidInfo,
  RaiderIoRun,
} from './types/raiderio.types';
import type { MessageKey } from '../i18n/types/i18n.types';

const API_URL = 'https://raider.io/api/v1';
const PROFILE_FIELDS = [
  'mythic_plus_scores_by_season:current',
  'mythic_plus_best_runs',
  'raid_progression',
].join(',');
const PROFILE_TTL_MS = 10 * 60_000;
const STATIC_TTL_MS = 24 * 60 * 60_000;
const UNAVAILABLE: MessageKey = 'errors.raiderIo.unavailable';

/**
 * Reads one of the best runs.
 *
 * @param raw - The run as Raider.IO sends it.
 * @returns The run, or `undefined` when it has no dungeon or level.
 */
function parseRun(raw: unknown): RaiderIoRun | undefined {
  const dungeon = stringOf(dig(raw, 'dungeon'));
  const level = numberOf(dig(raw, 'mythic_level'));
  if (!dungeon || level === undefined) {
    return undefined;
  }

  return {
    dungeon,
    shortName: stringOf(dig(raw, 'short_name')),
    level,
    upgrades: numberOf(dig(raw, 'num_keystone_upgrades')) ?? 0,
    clearTimeMs: numberOf(dig(raw, 'clear_time_ms')),
  };
}

/**
 * Reads the progress of every raid.
 *
 * @param raw - The `raid_progression` object, keyed by slug.
 * @returns The raids with a summary.
 */
function parseRaids(raw: unknown): RaiderIoRaid[] {
  if (typeof raw !== 'object' || raw === null) {
    return [];
  }

  return Object.entries(raw).flatMap(([slug, progress]) => {
    const summary = stringOf(dig(progress, 'summary'));
    const totalBosses = numberOf(dig(progress, 'total_bosses'));

    return summary && totalBosses !== undefined
      ? [
          {
            slug,
            summary,
            totalBosses,
            expansionId: numberOf(dig(progress, 'expansion_id')),
          },
        ]
      : [];
  });
}

/**
 * Turns the answer of Raider.IO into ours.
 *
 * @param raw - The profile as Raider.IO sends it.
 * @returns The profile.
 */
export function parseProfile(raw: unknown): RaiderIoProfile {
  const season = dig(raw, 'mythic_plus_scores_by_season');
  const current: unknown = Array.isArray(season) ? season[0] : undefined;
  const runs = dig(raw, 'mythic_plus_best_runs');

  return {
    score: numberOf(dig(current, 'segments', 'all', 'score')),
    scoreColor: stringOf(dig(current, 'segments', 'all', 'color')),
    profileUrl: stringOf(dig(raw, 'profile_url')),
    bestRuns: Array.isArray(runs)
      ? (runs as unknown[]).flatMap(run => parseRun(run) ?? [])
      : [],
    raids: parseRaids(dig(raw, 'raid_progression')),
  };
}

/**
 * Gets the Mythic+ score, best runs and raid progress of a retail character.
 *
 * @param region - Region of the character.
 * @param realm - Slug of its realm.
 * @param name - Its name.
 * @returns What Raider.IO knows, or `undefined` when it does not know the character.
 * @throws {UpstreamError} When Raider.IO fails.
 */
export const getRaiderIoProfile = (
  region: WowRegion,
  realm: string,
  name: string,
): Promise<RaiderIoProfile | undefined> =>
  cachedUpstream(
    `raiderio:profile:${region}:${realm}:${name.toLowerCase()}`,
    PROFILE_TTL_MS,
    'Raider.IO profile',
    UNAVAILABLE,
    async () => {
      try {
        const { data } = await http.get<unknown>(
          `${API_URL}/characters/profile`,
          {
            params: { region, realm, name, fields: PROFILE_FIELDS },
          },
        );

        return parseProfile(data);
      } catch (error) {
        if (error instanceof HttpError && error.status === 400) {
          return undefined;
        }

        throw error;
      }
    },
  );

/**
 * Gets the names of the raids of an expansion and until when each one is current.
 *
 * @param expansionId - Id of the expansion (`11` is Midnight).
 * @returns Each raid, by slug.
 * @throws {UpstreamError} When Raider.IO fails.
 */
export const getRaidInfo = (
  expansionId: number,
): Promise<Map<string, RaiderIoRaidInfo>> =>
  cachedUpstream(
    `raiderio:raids:${expansionId}`,
    STATIC_TTL_MS,
    'Raider.IO raids',
    UNAVAILABLE,
    async () => {
      const { data } = await http.get<unknown>(
        `${API_URL}/raiding/static-data`,
        {
          // eslint-disable-next-line camelcase
          params: { expansion_id: expansionId },
        },
      );
      const raids = dig(data, 'raids');
      if (!Array.isArray(raids)) {
        throw new Error('unexpected raid data');
      }

      return new Map(
        (raids as unknown[]).flatMap(raid => {
          const slug = stringOf(dig(raid, 'slug'));
          const name = stringOf(dig(raid, 'name'));
          return slug && name
            ? [
                [
                  slug,
                  { name, endsAt: stringOf(dig(raid, 'ends', 'us')) },
                ] as const,
              ]
            : [];
        }),
      );
    },
  );
