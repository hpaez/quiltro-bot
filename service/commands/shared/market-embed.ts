import { EmbedBuilder } from 'discord.js';
import type { MarketEmbedData } from '../../business-logic/types/market.types';

/**
 * Builds the embed with the price of an asset (stock, fund, index or crypto).
 *
 * @param data - The price and its details, from the business logic.
 * @returns The embed ready to be sent.
 */
export const buildMarketEmbed = (data: MarketEmbedData): EmbedBuilder =>
  new EmbedBuilder()
    .setColor(data.color)
    .setTitle(data.title)
    .setURL(data.url)
    .setDescription(data.description)
    .addFields(data.fields)
    .setFooter({ text: data.source });
