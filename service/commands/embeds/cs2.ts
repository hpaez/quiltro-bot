import { EmbedBuilder } from 'discord.js';
import type { Cs2EmbedData } from '../../business-logic/types/cs2.types';

const GAME_ICON_URL =
  'https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/730/8dbc71957312bbd3baea65848b545be9eae2a355.jpg';

/**
 * Builds the embed of a CS2 player: the source in the author line, the player as
 * the title and its avatar as the thumbnail.
 *
 * @param data - The player, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildCs2Embed(data: Cs2EmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(data.color)
    .setAuthor({ name: data.game, iconURL: GAME_ICON_URL })
    .setTitle(data.title)
    .setURL(data.url)
    .setDescription(data.description)
    .setThumbnail(data.thumbnail ?? null)
    .addFields(data.fields)
    .setFooter({ text: data.source })
    .setTimestamp();
}
