import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type { BdoPlayerEmbedData } from '../../business-logic/embed.types';

const SITE_URL = 'https://www.sa.playblackdesert.com/es-MX';
/** PNG version of the site's favicon (Discord cannot render the site's .ico/.svg logo). */
const SITE_ICON_URL =
  'https://www.google.com/s2/favicons?domain=sa.playblackdesert.com&sz=256';

/**
 * Builds the embed shown by both Black Desert Online search commands.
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
    .setColor(0xd35400)
    .setTitle(player.familyName)
    .setURL(player.website)
    .setAuthor({
      name: 'Black Desert Online SA',
      url: SITE_URL,
      iconURL: SITE_ICON_URL,
    })
    .setDescription(
      player.isMainCharacter
        ? '🎮 Su personaje principal es:'
        : '🎮 Personaje encontrado:',
    )
    .addFields(
      { name: '🧙 Nombre', value: player.characterName, inline: true },
      {
        name: '⚔️ Clase',
        value: classEmoji
          ? `${classEmoji} ${player.className}`
          : player.className,
        inline: true,
      },
      { name: '📊 Nivel', value: player.characterLevel, inline: true },
      { name: '🏰 Guild', value: player.guildName },
      { name: '📅 Registrado desde', value: player.createdAt, inline: true },
      { name: '💪 Gear Score', value: player.gearScore, inline: true },
    );

  // Searching a specific character: say which family it belongs to.
  if (!player.isMainCharacter) {
    // After the guild, so it shares the row with the registration date and Gear Score.
    embed.spliceFields(4, 0, {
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
      .setEmoji('🔗')
      .setLabel('Ver perfil')
      .setURL(player.website),
  );
