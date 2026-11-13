import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getBipCard } from '../business-logic/bip';
import { buildBipEmbed } from './embeds/bip';

const NUMBER_OPTION = 'number';

export const data = new SlashCommandBuilder()
  .setName('bip')
  .setDescription('Show the balance of a bip! card (only you see the answer)')
  .addStringOption(option =>
    option
      .setName(NUMBER_OPTION)
      .setDescription('Number on the back of the card')
      .setRequired(true)
      .setMinLength(8)
      .setMaxLength(14),
  );

export const ephemeral = true;

/**
 * Shows the balance of the card. The reply is private: a card number and its
 * balance are personal data.
 *
 * @param interaction - The interaction triggering the command (already deferred, privately).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  return interaction.editReply({
    embeds: [
      buildBipEmbed(
        await getBipCard(interaction.options.getString(NUMBER_OPTION, true)),
      ),
    ],
  });
}
