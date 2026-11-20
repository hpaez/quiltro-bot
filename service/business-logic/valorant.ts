import { cached } from '../helper/cache';
import { UserError } from '../helper/errors';
import { toBanner } from '../helper/image';
import { orNothing } from '../helper/optional';
import { getPlayer } from '../integrations/henrikdev';
import { downloadImage, getMapSplashes } from '../integrations/valorant-api';
import type {
  RiotId,
  ValorantRecord,
} from '../integrations/types/henrikdev.types';
import type { ValorantPlayerEmbedData } from './types/valorant.types';
import { getCatalog, t } from '../i18n/i18n';

const CARD_URL = 'https://media.valorant-api.com/playercards';
const RANK_ICON_URL =
  'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04';
const PROFILE_URL = 'https://tracker.gg/valorant/profile/riot';
const BANNER_TTL_MS = 24 * 60 * 60 * 1000;
const BANNER_TIMEOUT_MS = 5000;
const DEFAULT_COLOR = 0xff4655;

const RANK_COLORS: readonly (readonly [lastTier: number, color: number])[] = [
  [5, 0x868986],
  [8, 0xa5855d],
  [11, 0xbbc2c2],
  [14, 0xeccf56],
  [17, 0x59a9b6],
  [20, 0xb489c4],
  [23, 0x6ae2af],
  [26, 0xbb3d65],
  [27, 0xffffaa],
];

const SEASON_CODE = /^e(\d+)a(\d+)$/i;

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
    throw new UserError(t({ id: 'valorant.invalidRiotId' }), 'typing keyboard');
  }

  return { name, tag };
}

/**
 * Finds a name in a table of the catalog.
 *
 * @param table - The table, by key.
 * @param key - The key.
 * @returns The name, or `undefined` when the table does not have it.
 */
const fromTable = (
  table: Readonly<Record<string, string>>,
  key: string,
): string | undefined => table[key];

/**
 * Names the region of an account, with its flag.
 *
 * @param region - Region code HenrikDev sends (`na`, `latam`...).
 * @returns The region name, or the code in capitals when it is not known.
 */
const formatRegion = (region: string): string =>
  fromTable(getCatalog().valorant.regions, region.toLowerCase()) ??
  `🌐 ${region.toUpperCase()}`;

/**
 * Writes the wins and losses with the win rate (`56% win rate (230 V · 182 D)`).
 *
 * @param record - Wins and losses over every season.
 * @returns The record as text.
 */
const formatRecord = ({ wins, losses }: ValorantRecord): string =>
  t({
    id: 'valorant.record',
    params: {
      percent: Math.round((wins / (wins + losses)) * 100),
      wins,
      losses,
    },
  });

/**
 * Spells out a season code (`e4a2` becomes `Ep. 4, Acto 2`).
 *
 * @param code - Season code from the API.
 * @returns The readable season, or the code itself when it has another shape.
 */
function formatSeason(code: string): string {
  const match = SEASON_CODE.exec(code);
  return match
    ? t({
        id: 'valorant.season',
        params: { episode: match[1] ?? '', act: match[2] ?? '' },
      })
    : code.toUpperCase();
}

/**
 * Picks the color of a rank family.
 *
 * @param tierId - Tier number, 0 when the player has no rank.
 * @returns The color of its family, or Valorant red without a rank.
 */
const getRankColor = (tierId: number): number =>
  tierId > 0
    ? (RANK_COLORS.find(([lastTier]) => tierId <= lastTier)?.[1] ??
      DEFAULT_COLOR)
    : DEFAULT_COLOR;

/**
 * Picks a competitive map at random and prepares its screenshot as a light
 * banner. The reduced picture of each map is kept for a day, so only the first
 * time a map comes up it has to be downloaded and shrunk.
 *
 * @returns The banner, or `undefined` when there is none.
 */
async function loadBanner(): Promise<Buffer | undefined> {
  const splashes = await cached(
    'valorant-map-splashes',
    BANNER_TTL_MS,
    getMapSplashes,
  );
  const splash = splashes[Math.floor(Math.random() * splashes.length)];
  if (splash === undefined) {
    return undefined;
  }

  return cached(`valorant-banner:${splash}`, BANNER_TTL_MS, async () =>
    toBanner(await downloadImage(splash)),
  );
}

/**
 * Gets the banner of the game. It is only decoration, so any failure or delay
 * means the reply goes without it.
 *
 * @returns The banner as JPEG, or `undefined` when it is not available.
 */
const getBanner = (): Promise<Buffer | undefined> =>
  orNothing(loadBanner(), BANNER_TIMEOUT_MS);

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
  const riotId = parseRiotId(query);
  const [player, image] = await Promise.all([getPlayer(riotId), getBanner()]);

  return {
    title: `${player.name}#${player.tag}`,
    level: String(player.level),
    region: formatRegion(player.region),
    rank: player.isRanked
      ? `${player.rank} · ${player.rr} RR`
      : player.gamesNeeded > 0
        ? t({
            id: 'valorant.unrankedMissing',
            params: { count: player.gamesNeeded },
          })
        : t({ id: 'valorant.unranked' }),
    rankTier: player.tierId,
    rankIcon: `${RANK_ICON_URL}/${player.tierId}/largeicon.png`,
    color: getRankColor(player.tierId),
    peak: player.peakRank
      ? `${player.peakRank}${player.peakSeason ? ` (${formatSeason(player.peakSeason)})` : ''}`
      : t({ id: 'common.notAvailable' }),
    leaderboard: player.leaderboardRank
      ? `#${player.leaderboardRank}`
      : undefined,
    shields: player.shields > 0 ? '🛡️'.repeat(player.shields) : undefined,
    record: player.record ? formatRecord(player.record) : undefined,
    card: `${CARD_URL}/${player.cardId}/displayicon.png`,
    image,
    website: `${PROFILE_URL}/${encodeURIComponent(`${player.name}#${player.tag}`)}/overview`,
  };
}
