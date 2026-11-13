import { EmbedBuilder } from 'discord.js';
import type { WowEmbedData } from '../../business-logic/types/wow.types';

const GAME_ICON_URL =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/WoW_icon.svg/120px-WoW_icon.svg.png';

/**
 * Builds the embed of a World of Warcraft character: the game in the author line,
 * the character as the title, its avatar as the thumbnail and its picture below.
 *
 * @param data - The character, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildWowEmbed(data: WowEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(data.color)
    .setAuthor({ name: data.game, iconURL: GAME_ICON_URL })
    .setTitle(data.title)
    .setURL(data.url ?? null)
    .setDescription(data.description)
    .setThumbnail(data.thumbnail ?? null)
    .setImage(data.image ?? null)
    .addFields(data.fields)
    .setFooter({ text: data.source })
    .setTimestamp();
}
