import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getCrypto } from '../../business-logic/crypto';
import { buildMarketEmbed } from '../market-embed';
import { getSearchTerm, SEARCH_OPTION } from '../options';

/** Definition of the `/crypto` slash command. */
export const data = new SlashCommandBuilder()
  .setName('crypto')
  .setDescription('Price and changes of a cryptocurrency, in dollars and pesos')
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Symbol or name (e.g. BTC, ethereum)')
      .setRequired(true),
  );

/**
 * Shows the latest price of a cryptocurrency.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const crypto = await getCrypto(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildMarketEmbed(crypto)] });
}
