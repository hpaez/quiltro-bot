import { discordTimestamp } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import { orNothing } from '../helper/optional';
import { formatNumber } from '../helper/price';
import {
  findFaceitPlayerByNickname,
  findFaceitPlayerBySteamId,
  getFaceitStats,
} from '../integrations/faceit';
import { getLeetifyProfile } from '../integrations/leetify';
import {
  getSteamProfile,
  isSteamReference,
  parseSteamInput,
} from '../integrations/steamcommunity';
import type {
  FaceitPlayer,
  FaceitStats,
} from '../integrations/types/faceit.types';
import type {
  LeetifyMatch,
  LeetifyProfile,
} from '../integrations/types/leetify.types';
import { LeetifyOutcome } from '../integrations/types/leetify.types';
import type { SteamProfile } from '../integrations/types/steamcommunity.types';
import type {
  Cs2EmbedData,
  Cs2FaceitLookup,
  Cs2Field,
  Cs2Link,
} from './types/cs2.types';
import { Cs2Site, Cs2Source } from './types/cs2.types';
import { t } from '../i18n/i18n';

const OPTIONAL_TIMEOUT_MS = 5_000;
const RECENT_MATCHES = 5;
const TOP_MAPS = 3;
const NOT_AVAILABLE = 'N/D';
const PERCENT = 100;

const PREMIER_BANDS: readonly [number, number][] = [
  [30_000, 0xffd700],
  [25_000, 0xeb4b4b],
  [20_000, 0xd32ce6],
  [15_000, 0x8847ff],
  [10_000, 0x4b69ff],
  [5_000, 0x5e98d9],
  [0, 0xb0c3d9],
];

const FACEIT_LEVEL_COLORS: Readonly<Record<number, number>> = {
  1: 0xeeeeee,
  2: 0x1ce400,
  3: 0x1ce400,
  4: 0xffc800,
  5: 0xffc800,
  6: 0xffc800,
  7: 0xffc800,
  8: 0xff6309,
  9: 0xff6309,
  10: 0xfe1f00,
};

const FACEIT_LEVEL_STARTS = [
  0, 100, 501, 751, 901, 1051, 1201, 1351, 1531, 1751, 2001,
];

const MAP_NAMES: Readonly<Record<string, string>> = {
  dust2: 'Dust II',
};

const OUTCOME_EMOJI: Record<LeetifyOutcome, string> = {
  [LeetifyOutcome.Win]: '✅',
  [LeetifyOutcome.Loss]: '❌',
  [LeetifyOutcome.Tie]: '➖',
};

/**
 * @param value - A number.
 * @param decimals - Decimals to show.
 * @returns The number in the format of the current language, or `N/D` when it is missing.
 */
const show = (value: number | undefined, decimals = 0): string =>
  value === undefined ? NOT_AVAILABLE : formatNumber(value, decimals);

/**
 * @param value - A percent, already from 0 to 100.
 * @returns For example `52%`, or `N/D` when it is missing.
 */
const percent = (value: number | undefined): string =>
  value === undefined ? NOT_AVAILABLE : `${formatNumber(value, 0)}%`;

/**
 * Writes the name of a map the way players say it.
 *
 * @param map - Name in the game (`de_dust2`) or in FACEIT (`Dust2`).
 * @returns For example `Dust II` or `Mirage`.
 */
export function mapName(map: string): string {
  const bare = map.replace(/^(de|cs|ar)_/i, '').toLowerCase();
  return MAP_NAMES[bare] ?? bare.charAt(0).toUpperCase() + bare.slice(1);
}

/**
 * Picks the color of a Premier rating, like the game does.
 *
 * @param rating - The CS Rating.
 * @returns The color of its band (grey, light blue, blue, purple, pink, red or gold).
 */
export function premierColor(rating: number | undefined): number {
  const band = PREMIER_BANDS.find(([from]) => (rating ?? 0) >= from);
  return band?.[1] ?? 0xb0c3d9;
}

/**
 * Finds the Steam profile the user wrote.
 *
 * @param text - What the user wrote.
 * @returns The profile.
 * @throws {UserError} When the text is not a Steam profile.
 * @throws {NotFoundError} When Steam does not know it.
 */
async function requireSteamProfile(text: string): Promise<SteamProfile> {
  const input = parseSteamInput(text);
  if (!input) {
    throw new UserError(t({ id: 'cs2.needSteamProfile' }));
  }
  const profile = await getSteamProfile(input);
  if (!profile) {
    throw new NotFoundError(
      t({ id: 'cs2.steamNotFound', params: { name: text.trim() } }),
      'lost confused',
    );
  }
  return profile;
}

/**
 * Writes one of the latest matches of Leetify.
 *
 * @param match - The match.
 * @returns For example `✅ Dust II 13-10 · <t:..:R>`.
 */
function describeMatch(match: LeetifyMatch): string {
  const result = match.outcome ? OUTCOME_EMOJI[match.outcome] : '•';
  const score =
    match.ownScore === undefined || match.enemyScore === undefined
      ? ''
      : ` ${match.ownScore}-${match.enemyScore}`;
  const when = match.finishedAt
    ? ` · ${discordTimestamp(match.finishedAt)}`
    : '';
  return `${result} ${mapName(match.map)}${score}${when}`;
}

/**
 * Builds the fields of a Leetify profile.
 *
 * @param profile - The profile.
 * @returns Matches, win rate, head accuracy, ratings, other ranks and the latest matches.
 */
function leetifyFields(profile: LeetifyProfile): Cs2Field[] {
  const fields: Cs2Field[] = [
    {
      name: t({ id: 'cs2.matches' }),
      value: show(profile.matches),
      inline: true,
    },
    {
      name: t({ id: 'cs2.winRate' }),
      value: percent(
        profile.winRate === undefined ? undefined : profile.winRate * PERCENT,
      ),
      inline: true,
    },
    {
      name: t({ id: 'cs2.headAccuracy' }),
      value: percent(profile.headAccuracy),
      inline: true,
    },
    {
      name: t({ id: 'cs2.leetifyRatings' }),
      value: t({
        id: 'cs2.leetifyRatingsValue',
        params: {
          aim: show(profile.aim),
          positioning: show(profile.positioning),
          utility: show(profile.utility),
        },
      }),
      inline: false,
    },
  ];

  const others = [
    profile.faceitLevel
      ? t({ id: 'cs2.faceitLevel', params: { level: profile.faceitLevel } })
      : undefined,
    profile.wingman
      ? t({ id: 'cs2.wingmanRank', params: { rank: profile.wingman } })
      : undefined,
  ].filter(Boolean);
  if (others.length > 0) {
    fields.push({
      name: t({ id: 'cs2.otherRanks' }),
      value: others.join(' · '),
      inline: false,
    });
  }

  const matches = profile.recentMatches.slice(0, RECENT_MATCHES);
  if (matches.length > 0) {
    fields.push({
      name: t({ id: 'cs2.recentMatches' }),
      value: matches.map(describeMatch).join('\n'),
      inline: false,
    });
  }
  return fields;
}

/**
 * Builds the Premier card of a player, with the data of Leetify.
 *
 * @param text - Steam profile written by the user.
 * @returns What the embed shows.
 * @throws {UserError} When the text is not a Steam profile.
 * @throws {NotFoundError} When Steam or Leetify do not know the player.
 * @throws {UpstreamError} When Steam or Leetify fail.
 */
async function getPremierProfile(text: string): Promise<Cs2EmbedData> {
  const steam = await requireSteamProfile(text);
  const profile = await getLeetifyProfile(steam.id);
  const name = steam.name ?? profile?.name ?? steam.id;
  if (!profile) {
    throw new NotFoundError(
      t({ id: 'cs2.noLeetify', params: { name } }),
      'counter strike',
    );
  }

  const leetifyUrl = `https://leetify.com/app/profile/${steam.id}`;
  const bans =
    profile.bans.length > 0
      ? `\n${t({ id: 'cs2.bannedIn', params: { bans: profile.bans.join(', ') } })}`
      : '';

  return {
    game: 'Counter-Strike 2 · Premier',
    title: name,
    url: leetifyUrl,
    color: premierColor(profile.premier),
    description: `${
      profile.premier
        ? `### 🏅 CS Rating ${formatNumber(profile.premier, 0)}`
        : t({ id: 'cs2.noPremierRating' })
    }${bans}`,
    thumbnail: steam.avatar,
    fields: leetifyFields(profile),
    source: t({ id: 'common.dataFrom', params: { source: 'Leetify' } }),
    links: [
      {
        site: Cs2Site.Leetify,
        emoji: '📈',
        label: t({ id: 'common.viewOn', params: { site: 'Leetify' } }),
        url: leetifyUrl,
      },
    ],
  };
}

/**
 * Finds the FACEIT player the user wrote: by Steam profile when it is a SteamID64
 * or a Steam link, by nickname otherwise.
 *
 * @param text - What the user wrote.
 * @returns The player and, when the search went through Steam, its Steam profile.
 * @throws {NotFoundError} When FACEIT does not know the player.
 */
async function requireFaceitPlayer(text: string): Promise<Cs2FaceitLookup> {
  if (isSteamReference(text)) {
    const steam = await requireSteamProfile(text);
    const player = await findFaceitPlayerBySteamId(steam.id);
    if (!player) {
      throw new NotFoundError(
        t({
          id: 'cs2.noFaceitForSteam',
          params: { name: steam.name ?? steam.id },
        }),
        'counter strike',
      );
    }
    return { player, steam };
  }

  const nickname = text.trim();
  const player = await findFaceitPlayerByNickname(nickname);
  if (!player) {
    throw new NotFoundError(
      t({ id: 'cs2.faceitNotFound', params: { name: nickname } }),
      'counter strike',
    );
  }
  return { player };
}

/**
 * Writes the level, the Elo and how much is missing for the next level.
 *
 * @param player - The player.
 * @returns For example `### Nivel 8 · 1.650 Elo` and `Faltan 101 Elo para el nivel 9`.
 */
function describeLevel(player: FaceitPlayer): string {
  if (player.level === undefined) {
    return t({ id: 'cs2.noFaceitMatches' });
  }
  const elo =
    player.elo === undefined ? '' : ` · ${formatNumber(player.elo, 0)} Elo`;
  const nextStart = FACEIT_LEVEL_STARTS[player.level + 1];
  const missing =
    player.elo !== undefined && nextStart !== undefined
      ? `\n${t({
          id: 'cs2.eloMissing',
          params: {
            elo: formatNumber(Math.max(nextStart - player.elo, 0), 0),
            level: player.level + 1,
          },
        })}`
      : '';
  const country = player.country
    ? `\n:flag_${player.country}: ${player.region ?? ''}`.trimEnd()
    : '';
  return `### ${t({ id: 'cs2.level', params: { level: player.level } })}${elo}${missing}${country}`;
}

/**
 * Builds the fields of the FACEIT statistics.
 *
 * @param stats - The statistics, when there are.
 * @returns Matches, win rate, K/D, headshots, streak, latest results and best maps.
 */
function faceitFields(stats: FaceitStats | undefined): Cs2Field[] {
  if (!stats) {
    return [];
  }
  const fields: Cs2Field[] = [
    {
      name: t({ id: 'cs2.matches' }),
      value: show(stats.matches),
      inline: true,
    },
    {
      name: t({ id: 'cs2.winRate' }),
      value: percent(stats.winRate),
      inline: true,
    },
    { name: '🔫 K/D', value: show(stats.kd, 2), inline: true },
    { name: '🎯 Headshots', value: percent(stats.headshots), inline: true },
    {
      name: t({ id: 'cs2.bestStreak' }),
      value: show(stats.longestStreak),
      inline: true,
    },
  ];

  if (stats.recentResults.length > 0) {
    fields.push({
      name: t({ id: 'cs2.recentResults' }),
      value: stats.recentResults.map(win => (win ? '✅' : '❌')).join(' '),
      inline: true,
    });
  }

  const maps = [...stats.maps]
    .sort((first, second) => second.matches - first.matches)
    .slice(0, TOP_MAPS);
  if (maps.length > 0) {
    fields.push({
      name: t({ id: 'cs2.topMaps' }),
      value: maps
        .map(map =>
          t({
            id: 'cs2.mapLine',
            params: {
              map: mapName(map.map),
              matches: formatNumber(map.matches, 0),
              winRate: percent(map.winRate),
              kd: show(map.kd, 2),
            },
          }),
        )
        .join('\n'),
      inline: false,
    });
  }
  return fields;
}

/**
 * Builds the FACEIT card of a player.
 *
 * @param text - Nickname of FACEIT or Steam profile written by the user.
 * @returns What the embed shows.
 * @throws {UserError} When the FACEIT key is not configured.
 * @throws {NotFoundError} When FACEIT does not know the player.
 * @throws {UpstreamError} When FACEIT or Steam fail.
 */
async function getFaceitProfile(text: string): Promise<Cs2EmbedData> {
  const { player, steam } = await requireFaceitPlayer(text);
  const stats = await orNothing(getFaceitStats(player.id), OPTIONAL_TIMEOUT_MS);
  const links: Cs2Link[] = [
    {
      site: Cs2Site.Faceit,
      emoji: '🟧',
      label: t({ id: 'common.viewOn', params: { site: 'FACEIT' } }),
      url: player.url,
    },
  ];

  return {
    game: 'Counter-Strike 2 · FACEIT',
    title: player.nickname,
    url: player.url,
    color:
      (player.level === undefined
        ? undefined
        : FACEIT_LEVEL_COLORS[player.level]) ?? 0xff5500,
    description: describeLevel(player),
    thumbnail: player.avatar ?? steam?.avatar,
    fields: faceitFields(stats),
    source: t({ id: 'common.dataFrom', params: { source: 'FACEIT' } }),
    links,
  };
}

/**
 * Finds a CS2 player in Premier (with Leetify) or in FACEIT.
 *
 * @param source - Premier or FACEIT.
 * @param text - Steam profile (both) or FACEIT nickname (FACEIT only).
 * @returns What the embed shows.
 * @throws {UserError} When the text is not usable or FACEIT is not configured.
 * @throws {NotFoundError} When the player does not exist in the source.
 * @throws {UpstreamError} When a source fails.
 */
export const getCs2Profile = (
  source: Cs2Source,
  text: string,
): Promise<Cs2EmbedData> =>
  source === Cs2Source.Faceit
    ? getFaceitProfile(text)
    : getPremierProfile(text);
