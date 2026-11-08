import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  getServiceStatus,
  getStatusOverview,
  STATUS_CHOICES,
} from '../business-logic/status';
import {
  buildStatusEmbed,
  buildStatusOverviewEmbed,
  buildStatusRow,
} from './embeds/status';

const SERVICE_OPTION = 'service';

/** Definition of the `/status` slash command. */
export const data = new SlashCommandBuilder()
  .setName('status')
  .setDescription(
    'Check whether a service is up (Claude, GitHub, Steam, AWS...)',
  )
  .addStringOption(option =>
    option
      .setName(SERVICE_OPTION)
      .setDescription('Service to check (leave empty to see them all)')
      .addChoices(...STATUS_CHOICES),
  );

/**
 * Shows the state of the chosen service, or of all of them.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const service = interaction.options.getString(SERVICE_OPTION);

  if (service === null) {
    return interaction.editReply({
      embeds: [buildStatusOverviewEmbed(await getStatusOverview())],
    });
  }

  const status = await getServiceStatus(service);
  return interaction.editReply({
    embeds: [buildStatusEmbed(status)],
    components: [buildStatusRow(status)],
  });
}
