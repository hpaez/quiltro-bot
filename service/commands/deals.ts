import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { findSteamDeals, MAX_DEAL_PRICE } from '../business-logic/offers';
import { buildDealsEmbed } from './embeds/feeds';

const PRICE_OPTION = 'max-price';

/** Definition of the `/deals` slash command. */
export const data = new SlashCommandBuilder()
  .setName('deals')
  .setDescription('The best discounts on Steam right now')
  .addNumberOption(option =>
    option
      .setName(PRICE_OPTION)
      .setDescription('Most a game can cost, in US dollars (15 by default)')
      .setMinValue(1)
      .setMaxValue(MAX_DEAL_PRICE),
  );

/**
 * Lists the best deals of Steam.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const { maxPrice, deals } = await findSteamDeals(
    interaction.options.getNumber(PRICE_OPTION) ?? undefined,
  );

  return interaction.editReply({ embeds: [buildDealsEmbed(deals, maxPrice)] });
}
