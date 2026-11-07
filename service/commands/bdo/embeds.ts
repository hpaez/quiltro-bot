import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  hyperlink,
} from 'discord.js';
import type {
  BdoGuildEmbedData,
  BdoPlayerEmbedData,
} from '../../business-logic/embed.types';
import { EMBED_COLOR, SITE_ICON_URL, SITE_URL } from './site';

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
  player: BdoPlayerEmbedData,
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
        `-# ${player.isMainCharacter ? 'Personaje principal' : 'Personaje encontrado'}`,
      ].join('\n'),
    )
    .addFields(
      // The character: what it is and how strong it is.
      {
        name: '⚔️ Clase',
        value: classEmoji
          ? `${classEmoji} ${player.className}`
          : player.className,
        inline: true,
      },
      { name: '📊 Nivel', value: player.characterLevel, inline: true },
      { name: '💪 Gear Score', value: player.gearScore, inline: true },
      // The account: where the player belongs.
      {
        name: '🏰 Gremio',
        value: player.guildUrl
          ? hyperlink(player.guildName, player.guildUrl)
          : player.guildName,
        inline: true,
      },
      { name: '📅 Registrada desde', value: player.createdAt, inline: true },
    );

  // Searching a specific character: say which family it belongs to.
  if (!player.isMainCharacter) {
    embed.addFields({
      name: '🏠 Familia',
      value: player.familyName,
      inline: true,
    });
  }

  if (player.isPrivate) {
    embed.setFooter({
      text: '🔒 Este jugador mantiene parte de su perfil privada',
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
export const buildProfileRow = (
  player: BdoPlayerEmbedData,
): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setEmoji('👤')
      .setLabel('Ver perfil')
      .setURL(player.website),
  );

/**
 * Builds the embed shown when searching a guild.
 *
 * @param guild - The guild data returned by the business logic.
 * @param territoryEmoji - Emoji with the emblem of the occupied territory, shown left of its name.
 * @returns The embed ready to be sent.
 */
export function buildGuildEmbed(
  guild: BdoGuildEmbedData,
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
        `-# ${guild.hasTerritory ? 'Gremio con territorio' : 'Gremio encontrado'}`,
      ].join('\n'),
    )
    .addFields(
      {
        name: '👑 Líder',
        value: guild.leaderUrl
          ? hyperlink(guild.leaderName, guild.leaderUrl)
          : guild.leaderName,
        inline: true,
      },
      { name: '👥 Miembros', value: guild.memberCount, inline: true },
      { name: '📅 Creado el', value: guild.createdAt, inline: true },
      {
        name: '🏴 Territorio',
        value: territoryEmoji
          ? `${territoryEmoji} ${guild.occupation}`
          : guild.occupation,
      },
    );

  if (guild.isPrivate) {
    embed.setFooter({
      text: '🔒 Este gremio mantiene parte de su información privada',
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
export const buildGuildRow = (
  guild: BdoGuildEmbedData,
): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setEmoji('🏰')
      .setLabel('Ver gremio')
      .setURL(guild.website),
  );
