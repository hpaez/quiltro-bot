import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getDealPage, MAX_DEAL_PRICE } from '../business-logic/offers';
import { buildDealsMessage } from './shared/deals-message';

const PRICE_OPTION = 'max-price';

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
 * Shows the best deals of Steam one by one, with buttons to go through them.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const page = await getDealPage(
    interaction.options.getNumber(PRICE_OPTION) ?? undefined,
  );

  return interaction.editReply(buildDealsMessage(page));
}
