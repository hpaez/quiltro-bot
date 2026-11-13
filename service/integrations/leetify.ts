import { config } from '../helper/config';
import { dig, numberOf, stringOf } from '../helper/guards';
import { HttpError, http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { LeetifyMatch, LeetifyProfile } from './types/leetify.types';
import { LeetifyOutcome } from './types/leetify.types';

const PROFILE_URL = 'https://api-public.cs-prod.leetify.com/v3/profile';
const CACHE_TTL_MS = 5 * 60_000;
const OUTCOMES: readonly string[] = Object.values(LeetifyOutcome);

/**
 * Reads one of the latest matches.
 *
 * @param raw - The match as Leetify sends it.
 * @returns The match, or `undefined` when it has no map.
 */
function parseMatch(raw: unknown): LeetifyMatch | undefined {
  const map = stringOf(dig(raw, 'map_name'));
  if (!map) {
    return undefined;
  }
  const outcome = stringOf(dig(raw, 'outcome'));
  const score = dig(raw, 'score');
  const [own, enemy] = Array.isArray(score) ? (score as unknown[]) : [];

  return {
    map,
    outcome:
      outcome && OUTCOMES.includes(outcome)
        ? (outcome as LeetifyOutcome)
        : undefined,
    ownScore: numberOf(own),
    enemyScore: numberOf(enemy),
    finishedAt: stringOf(dig(raw, 'finished_at')),
  };
}

/**
 * Turns the profile of Leetify into ours.
 *
 * @param raw - The profile as Leetify sends it.
 * @returns The profile.
 */
export function parseLeetifyProfile(raw: unknown): LeetifyProfile {
  const bans = dig(raw, 'bans');
  const matches = dig(raw, 'recent_matches');

  return {
    name: stringOf(dig(raw, 'name')),
    matches: numberOf(dig(raw, 'total_matches')),
    winRate: numberOf(dig(raw, 'winrate')),
    premier: numberOf(dig(raw, 'ranks', 'premier')),
    faceitLevel: numberOf(dig(raw, 'ranks', 'faceit')),
    wingman: numberOf(dig(raw, 'ranks', 'wingman')),
    aim: numberOf(dig(raw, 'rating', 'aim')),
    positioning: numberOf(dig(raw, 'rating', 'positioning')),
    utility: numberOf(dig(raw, 'rating', 'utility')),
    headAccuracy: numberOf(dig(raw, 'stats', 'accuracy_head')),
    bans: Array.isArray(bans)
      ? (bans as unknown[]).flatMap(ban => stringOf(dig(ban, 'platform')) ?? [])
      : [],
    recentMatches: Array.isArray(matches)
      ? (matches as unknown[]).flatMap(match => parseMatch(match) ?? [])
      : [],
  };
}

/**
 * Gets the CS2 profile of a player from the public API of Leetify. It works
 * without a key (with a lower limit); `LEETIFY_API_KEY` raises it.
 *
 * @param steamId - SteamID64 of the player.
 * @returns The profile, or `undefined` when Leetify has none (it only shows
 *   people who signed up to Leetify).
 * @throws {UpstreamError} When Leetify fails.
 */
export const getLeetifyProfile = (
  steamId: string,
): Promise<LeetifyProfile | undefined> =>
  cachedUpstream(
    `leetify:profile:${steamId}`,
    CACHE_TTL_MS,
    'Leetify profile',
    '🛠️ Leetify no está respondiendo. Prueba de nuevo en unos minutos.',
    async () => {
      const key = config.LEETIFY_API_KEY;
      try {
        const { data } = await http.get<unknown>(PROFILE_URL, {
          // eslint-disable-next-line camelcase
          params: { steam64_id: steamId },
          headers: key ? { authorization: `Bearer ${key}` } : undefined,
        });
        if (typeof data !== 'object' || data === null) {
          throw new Error('unexpected Leetify answer');
        }
        return parseLeetifyProfile(data);
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) {
          return undefined;
        }
        throw error;
      }
    },
  );
