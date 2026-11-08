import { orNothing } from '../helper/optional';
import {
  getGuildUrl,
  getProfileDetails,
  searchGuild,
  searchPlayer,
} from '../integrations/bdo';
import { SearchMethod } from '../integrations/types/bdo.types';
import type { BdoGuildEmbedData, BdoPlayerEmbedData } from './types/bdo.types';
import { getSteamBanner } from './steam-banner';

const PRIVATE_LABEL = '🔒 Privado';
/** Steam app id of Black Desert, only used for its banner. */
const BLACK_DESERT_STEAM_APP_ID = '582660';
/** The site writes the level as `Lv.61`. */
const LEVEL_PREFIX = /^lv\.?\s*/i;
/** Longest we wait for the profile page, which only adds extra data. */
const PROFILE_TIMEOUT_MS = 12_000;
const UNKNOWN_LABEL = 'Sin datos';

/**
 * Builds the Gear Score line: half of Attack + Defense, then the full value.
 *
 * @param attackDefense - Highest Attack + Defense, when the profile shows it.
 * @returns For example `356 (712 ATQ+DEF)`, or a label when it is not available.
 */
const formatGearScore = (attackDefense: number | undefined): string =>
  attackDefense === undefined
    ? PRIVATE_LABEL
    : `${Math.round(attackDefense / 2)} (${attackDefense} ATQ+DEF)`;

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
export async function getBdoPlayer(
  playerName: string,
  method: SearchMethod,
): Promise<BdoPlayerEmbedData> {
  const [player, image] = await Promise.all([
    searchPlayer(playerName, method),
    getSteamBanner(BLACK_DESERT_STEAM_APP_ID),
  ]);
  // Extra data: if the profile page fails, the card is still shown without it.
  const details = await orNothing(
    getProfileDetails(player.website),
    PROFILE_TIMEOUT_MS,
  );
  // Searching by family shows the main character, which only the profile says
  // (the first search result is not always it). Searching by character shows
  // exactly the character that was searched, as the search result lists it.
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
      ? PRIVATE_LABEL
      : levelText.replace(LEVEL_PREFIX, ''),
    guildName: guildHidden ? PRIVATE_LABEL : player.guildName || 'Sin guild',
    guildUrl: hasGuild ? getGuildUrl(player.guildName) : undefined,
    classImage: main?.classImage ?? player.classImage,
    classIcon: main?.classIcon ?? player.classIcon,
    isMainCharacter: main !== undefined,
    createdAt: details?.createdAt ?? UNKNOWN_LABEL,
    gearScore: details ? formatGearScore(details.attackDefense) : UNKNOWN_LABEL,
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
export async function getBdoGuild(
  guildName: string,
): Promise<BdoGuildEmbedData> {
  const [guild, image] = await Promise.all([
    searchGuild(guildName),
    getSteamBanner(BLACK_DESERT_STEAM_APP_ID),
  ]);
  const leaderHidden = guild.leaderName === '' || isHidden(guild.leaderName);
  const membersHidden = guild.memberCount === undefined;

  return {
    name: guild.name,
    leaderName: leaderHidden ? PRIVATE_LABEL : guild.leaderName,
    leaderUrl: leaderHidden ? undefined : guild.leaderUrl,
    createdAt: guild.createdAt || UNKNOWN_LABEL,
    memberCount: membersHidden ? PRIVATE_LABEL : String(guild.memberCount),
    occupation:
      guild.occupation === undefined
        ? UNKNOWN_LABEL
        : guild.occupation || 'Sin territorio',
    hasTerritory: Boolean(guild.occupation),
    isPrivate: leaderHidden || membersHidden,
    image,
    website: guild.website,
  };
}
