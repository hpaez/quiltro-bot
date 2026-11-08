import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getShipmentInfo } from '../business-logic/tracking';
import { buildTrackingEmbed, buildTrackingRow } from './embeds/tracking';

const CODE_OPTION = 'code';
const MAX_INPUT_LENGTH = 30;

/** Definition of the `/tracking` slash command. */
export const data = new SlashCommandBuilder()
  .setName('tracking')
  .setDescription('Follow a shipment (Blue Express for now)')
  .addStringOption(option =>
    option
      .setName(CODE_OPTION)
      .setDescription('Tracking code of the shipment (8 to 10 digits)')
      .setRequired(true)
      .setMaxLength(MAX_INPUT_LENGTH),
  );

/**
 * Shows where a Blue Express shipment is.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed and the link to the courier.
 * @throws {UserError} When the code does not look like a Blue Express code.
 * @throws {NotFoundError} When Blue Express does not know the code.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const shipment = await getShipmentInfo(
    interaction.options.getString(CODE_OPTION, true),
  );

  return interaction.editReply({
    embeds: [buildTrackingEmbed(shipment)],
    components: [buildTrackingRow(shipment)],
  });
}
