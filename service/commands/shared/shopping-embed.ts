import { EmbedBuilder } from 'discord.js';
import type { ShoppingEmbedData } from '../../business-logic/types/shopping.types';

/**
 * Builds the embed with the offers found by a shopping command.
 *
 * @param data - The offers and their context, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildShoppingEmbed(data: ShoppingEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(data.color)
    .setTitle(data.title)
    .setDescription(data.description)
    .addFields(data.fields)
    .setFooter({ text: data.source });

  if (data.url) {
    embed.setURL(data.url);
  }
  return embed;
}
