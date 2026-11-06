import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  hyperlink,
} from 'discord.js';
import type { BdoGuildEmbedData } from '../../business-logic/embed.types';
import { EMBED_COLOR, SITE_ICON_URL, SITE_URL } from './site';

/**
 * Builds the embed shown by `/search-guild-name`.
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
