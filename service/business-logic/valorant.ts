import { cached } from '../helper/cache';
import { UserError } from '../helper/errors';
import { toBanner } from '../helper/image';
import { orNothing } from '../helper/optional';
import {
  downloadImage,
  getMapSplashes,
  getPlayer,
} from '../integrations/valorant';
import type {
  RiotId,
  ValorantRecord,
} from '../integrations/types/valorant.types';
import type { ValorantPlayerEmbedData } from './types/valorant.types';

const NOT_AVAILABLE = 'N/D';
const CARD_URL = 'https://media.valorant-api.com/playercards';
/**
 * Rank icons of the current ranking schema (the last entry of
 * valorant-api.com/v1/competitivetiers); each tier number is a folder.
 */
const RANK_ICON_URL =
  'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04';
const PROFILE_URL = 'https://tracker.gg/valorant/profile/riot';
/** How long the list of map screenshots, and each reduced picture, is remembered. */
const BANNER_TTL_MS = 24 * 60 * 60 * 1000;
/** Longest we wait for the banner: it is decoration. A slow one is kept for the next time. */
const BANNER_TIMEOUT_MS = 5000;
/** Valorant red, for players without a rank. */
const DEFAULT_COLOR = 0xff4655;

/**
 * Color of each rank family (the ones the game uses), by the last tier number
 * of the family: Iron is tiers 3-5, Bronze 6-8... and Radiant is 27.
 */
const RANK_COLORS: readonly (readonly [lastTier: number, color: number])[] = [
  [5, 0x868986], // Iron
  [8, 0xa5855d], // Bronze
  [11, 0xbbc2c2], // Silver
  [14, 0xeccf56], // Gold
  [17, 0x59a9b6], // Platinum
  [20, 0xb489c4], // Diamond
  [23, 0x6ae2af], // Ascendant
  [26, 0xbb3d65], // Immortal
  [27, 0xffffaa], // Radiant
];

/** HenrikDev regions, with the name and flag shown to the user. */
const REGIONS: Readonly<Record<string, string>> = {
  na: '🇺🇸 Norteamérica',
  latam: '🌎 Latinoamérica',
  br: '🇧🇷 Brasil',
  eu: '🇪🇺 Europa',
  ap: '🌏 Asia-Pacífico',
  kr: '🇰🇷 Corea',
};

/** Season codes look like `e4a2`: episode 4, act 2. */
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
    throw new UserError(
      '✍️ Escribe el Riot ID completo, con su tag: **Nombre#TAG** (por ejemplo, Jett#LAS).',
      'typing keyboard',
    );
  }

  return { name, tag };
}

/**
 * Names the region of an account, with its flag.
 *
 * @param region - Region code HenrikDev sends (`na`, `latam`...).
 * @returns The region name, or the code in capitals when it is not known.
 */
const formatRegion = (region: string): string =>
  REGIONS[region.toLowerCase()] ?? `🌐 ${region.toUpperCase()}`;

/**
 * Writes the wins and losses with the win rate (`56% win rate (230 V · 182 D)`).
 *
 * @param record - Wins and losses over every season.
 * @returns The record as text.
 */
const formatRecord = ({ wins, losses }: ValorantRecord): string =>
  `${Math.round((wins / (wins + losses)) * 100)}% win rate (${wins} V · ${losses} D)`;

/**
 * Spells out a season code (`e4a2` becomes `Ep. 4, Acto 2`).
 *
 * @param code - Season code from the API.
 * @returns The readable season, or the code itself when it has another shape.
 */
function formatSeason(code: string): string {
  const match = SEASON_CODE.exec(code);
  return match ? `Ep. ${match[1]}, Acto ${match[2]}` : code.toUpperCase();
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
  if (splash === undefined) return undefined;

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
        ? `Sin rango (faltan ${player.gamesNeeded} partidas)`
        : 'Sin rango',
    rankTier: player.tierId,
    rankIcon: `${RANK_ICON_URL}/${player.tierId}/largeicon.png`,
    color: getRankColor(player.tierId),
    peak: player.peakRank
      ? `${player.peakRank}${player.peakSeason ? ` (${formatSeason(player.peakSeason)})` : ''}`
      : NOT_AVAILABLE,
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
