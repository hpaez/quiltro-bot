import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getStock } from '../../business-logic/stock';
import { buildMarketEmbed } from '../market-embed';
import { getSearchTerm, SEARCH_OPTION } from '../options';

/** Definition of the `/stock` slash command. */
export const data = new SlashCommandBuilder()
  .setName('stock')
  .setDescription('Price of a stock, fund or index (Chilean or international)')
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Name or ticker (e.g. copec, SQM-B, AAPL)')
      .setRequired(true),
  );

/**
 * Shows the latest price of a stock, fund or index.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const stock = await getStock(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildMarketEmbed(stock)] });
}
