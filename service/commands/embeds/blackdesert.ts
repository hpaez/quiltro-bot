import { EmbedBuilder, hyperlink } from 'discord.js';
import type {
  BlackDesertGuildEmbedData,
  BlackDesertPlayerEmbedData,
} from '../../business-logic/types/blackdesert.types';
import {
  EMBED_COLOR,
  SITE_ICON_URL,
  SITE_URL,
} from '../shared/blackdesert-site';
import { buildLinkRow } from '../shared/link-row';
import { t } from '../../i18n/i18n';

/**
 * Builds the embed shown when searching a player (by family or character name).
 *
 * The card has three levels: the family (title), the character (heading and
 * first row of fields) and the account (second row of fields).
 *
 * @param player - The player data returned by the business logic.
 * @param classEmoji - Emoji with the class icon, shown left of the class name.
 * @returns The embed ready to be sent.
 */
export function buildPlayerEmbed(
  player: BlackDesertPlayerEmbedData,
  classEmoji?: string,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setTitle(player.familyName)
    .setURL(player.website)
    .setAuthor({
      name: 'Black Desert Online SA',
      url: SITE_URL,
      iconURL: SITE_ICON_URL,
    })
    .setDescription(
      [
        `### 🧙 ${player.characterName}`,
        `-# ${t({ id: player.isMainCharacter ? 'blackDesert.mainCharacter' : 'blackDesert.characterFound' })}`,
      ].join('\n'),
    )
    .addFields(
      {
        name: t({ id: 'blackDesert.class' }),
        value: classEmoji
          ? `${classEmoji} ${player.className}`
          : player.className,
        inline: true,
      },
      {
        name: t({ id: 'blackDesert.level' }),
        value: player.characterLevel,
        inline: true,
      },
      { name: '💪 Gear Score', value: player.gearScore, inline: true },
      {
        name: t({ id: 'blackDesert.guild' }),
        value: player.guildUrl
          ? hyperlink(player.guildName, player.guildUrl)
          : player.guildName,
        inline: true,
      },
      {
        name: t({ id: 'blackDesert.registeredSince' }),
        value: player.createdAt,
        inline: true,
      },
    );

  if (!player.isMainCharacter) {
    embed.addFields({
      name: t({ id: 'blackDesert.family' }),
      value: player.familyName,
      inline: true,
    });
  }

  if (player.isPrivate) {
    embed.setFooter({
      text: t({ id: 'blackDesert.privatePlayer' }),
    });
  }

  if (player.classImage) {
    embed.setThumbnail(player.classImage);
  }

  if (player.image) {
    embed.setImage(player.image);
  }

  return embed;
}

/**
 * Builds the button that opens the player's profile on the official site.
 *
 * @param player - The player data returned by the business logic.
 * @returns The row with the link button.
 */
export const buildProfileRow = (player: BlackDesertPlayerEmbedData) =>
  buildLinkRow({
    emoji: '👤',
    label: t({ id: 'blackDesert.viewProfile' }),
    url: player.website,
  });

/**
 * Builds the embed shown when searching a guild.
 *
 * @param guild - The guild data returned by the business logic.
 * @param territoryEmoji - Emoji with the emblem of the occupied territory, shown left of its name.
 * @returns The embed ready to be sent.
 */
export function buildGuildEmbed(
  guild: BlackDesertGuildEmbedData,
  territoryEmoji?: string,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setTitle(guild.name)
    .setURL(guild.website)
    .setAuthor({
      name: 'Black Desert Online SA',
      url: SITE_URL,
      iconURL: SITE_ICON_URL,
    })
    .setDescription(
      [
        `### 🏰 ${guild.name}`,
        `-# ${t({ id: guild.hasTerritory ? 'blackDesert.guildWithTerritory' : 'blackDesert.guildFound' })}`,
      ].join('\n'),
    )
    .addFields(
      {
        name: t({ id: 'blackDesert.leader' }),
        value: guild.leaderUrl
          ? hyperlink(guild.leaderName, guild.leaderUrl)
          : guild.leaderName,
        inline: true,
      },
      {
        name: t({ id: 'blackDesert.members' }),
        value: guild.memberCount,
        inline: true,
      },
      {
        name: t({ id: 'blackDesert.createdAt' }),
        value: guild.createdAt,
        inline: true,
      },
      {
        name: t({ id: 'blackDesert.territory' }),
        value: territoryEmoji
          ? `${territoryEmoji} ${guild.occupation}`
          : guild.occupation,
      },
    );

  if (guild.isPrivate) {
    embed.setFooter({
      text: t({ id: 'blackDesert.privateGuild' }),
    });
  }

  if (guild.image) {
    embed.setImage(guild.image);
  }

  return embed;
}

/**
 * Builds the button that opens the guild page on the official site.
 *
 * @param guild - The guild data returned by the business logic.
 * @returns The row with the link button.
 */
export const buildGuildRow = (guild: BlackDesertGuildEmbedData) =>
  buildLinkRow({
    emoji: '🏰',
    label: t({ id: 'blackDesert.viewGuild' }),
    url: guild.website,
  });
