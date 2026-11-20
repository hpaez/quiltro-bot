import { orNothing } from '../helper/optional';
import {
  getGuildUrl,
  getProfileDetails,
  searchGuild,
  searchPlayer,
} from '../integrations/blackdesert';
import { SearchMethod } from '../integrations/types/blackdesert.types';
import type {
  BlackDesertGuildEmbedData,
  BlackDesertPlayerEmbedData,
} from './types/blackdesert.types';
import { getSteamBanner } from './steam-banner';
import { t } from '../i18n/i18n';

const BLACK_DESERT_STEAM_APP_ID = '582660';
const LEVEL_PREFIX = /^lv\.?\s*/i;
const PROFILE_TIMEOUT_MS = 12_000;

/**
 * Builds the Gear Score line: half of Attack + Defense, then the full value.
 *
 * @param attackDefense - Highest Attack + Defense, when the profile shows it.
 * @returns For example `356 (712 ATQ+DEF)`, or a label when it is not available.
 */
const formatGearScore = (attackDefense: number | undefined): string =>
  attackDefense === undefined
    ? t({ id: 'blackDesert.private' })
    : t({
        id: 'blackDesert.gearScore',
        params: { score: Math.round(attackDefense / 2), total: attackDefense },
      });

/**
 * Tells whether the site hides a value because the player made it private.
 *
 * @param text - Value as the site writes it.
 * @returns `true` when the value says `Privado`.
 */
const isHidden = (text: string): boolean => /privado/i.test(text);

/**
 * Gets a Black Desert Online player.
 * Throws a NotFoundError / UpstreamError when the player cannot be fetched.
 *
 * @param playerName - Family or character name to search.
 * @param method - Whether `playerName` is a family or a character name.
 * @returns The player, formatted for the embed.
 */
export async function getBlackDesertPlayer(
  playerName: string,
  method: SearchMethod,
): Promise<BlackDesertPlayerEmbedData> {
  const [player, image] = await Promise.all([
    searchPlayer(playerName, method),
    getSteamBanner(BLACK_DESERT_STEAM_APP_ID),
  ]);
  const details = await orNothing(
    getProfileDetails(player.website),
    PROFILE_TIMEOUT_MS,
  );
  const main =
    method === SearchMethod.FamilyName ? details?.mainCharacter : undefined;
  const levelText = main?.characterLevel.length
    ? main.characterLevel
    : player.characterLevel;
  const levelHidden = isHidden(levelText);
  const guildHidden = isHidden(player.guildName);
  const hasGuild = player.guildName !== '' && !guildHidden;

  return {
    familyName: player.familyName,
    characterName: main?.characterName ?? player.characterName,
    className: main?.className ?? player.className,
    characterLevel: levelHidden
      ? t({ id: 'blackDesert.private' })
      : levelText.replace(LEVEL_PREFIX, ''),
    guildName: guildHidden
      ? t({ id: 'blackDesert.private' })
      : player.guildName || t({ id: 'blackDesert.noGuild' }),
    guildUrl: hasGuild ? getGuildUrl(player.guildName) : undefined,
    classImage: main?.classImage ?? player.classImage,
    classIcon: main?.classIcon ?? player.classIcon,
    isMainCharacter: main !== undefined,
    createdAt: details?.createdAt ?? t({ id: 'blackDesert.noData' }),
    gearScore: details
      ? formatGearScore(details.attackDefense)
      : t({ id: 'blackDesert.noData' }),
    isPrivate:
      levelHidden || guildHidden || details?.attackDefense === undefined,
    image,
    website: player.website,
  };
}

/**
 * Gets a Black Desert Online guild.
 * Throws a NotFoundError / UpstreamError when the guild cannot be fetched.
 *
 * @param guildName - Exact name of the guild (the site does not search partial names).
 * @returns The guild, formatted for the embed.
 */
export async function getBlackDesertGuild(
  guildName: string,
): Promise<BlackDesertGuildEmbedData> {
  const [guild, image] = await Promise.all([
    searchGuild(guildName),
    getSteamBanner(BLACK_DESERT_STEAM_APP_ID),
  ]);
  const leaderHidden = guild.leaderName === '' || isHidden(guild.leaderName);
  const membersHidden = guild.memberCount === undefined;

  return {
    name: guild.name,
    leaderName: leaderHidden
      ? t({ id: 'blackDesert.private' })
      : guild.leaderName,
    leaderUrl: leaderHidden ? undefined : guild.leaderUrl,
    createdAt: guild.createdAt || t({ id: 'blackDesert.noData' }),
    memberCount: membersHidden
      ? t({ id: 'blackDesert.private' })
      : String(guild.memberCount),
    occupation:
      guild.occupation === undefined
        ? t({ id: 'blackDesert.noData' })
        : guild.occupation || t({ id: 'blackDesert.noTerritory' }),
    hasTerritory: Boolean(guild.occupation),
    isPrivate: leaderHidden || membersHidden,
    image,
    website: guild.website,
  };
}
