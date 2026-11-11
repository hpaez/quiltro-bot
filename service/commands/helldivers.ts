import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  getHelldiversFronts,
  getHelldiversStation,
  getHelldiversStatus,
} from '../business-logic/helldivers';
import {
  buildFrontsEmbed,
  buildOrdersEmbed,
  buildStationEmbed,
} from './embeds/helldivers';

const ACTIONS_OPTION = 'actions';

const ACTIONS = {
  orders: 'orders',
  campaigns: 'campaigns',
  station: 'station',
} as const;

export const data = new SlashCommandBuilder()
  .setName('helldivers')
  .setDescription('Follow the galactic war of Helldivers 2')
  .addStringOption(option =>
    option
      .setName(ACTIONS_OPTION)
      .setDescription('What to show (Major Orders by default)')
      .addChoices(
        { name: 'Major Orders', value: ACTIONS.orders },
        { name: 'Campaigns (busiest fronts)', value: ACTIONS.campaigns },
        { name: 'Democracy Space Station', value: ACTIONS.station },
      ),
  );

/**
 * Answers the action the user chose with its own embed.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  switch (interaction.options.getString(ACTIONS_OPTION)) {
    case ACTIONS.campaigns:
      return interaction.editReply({
        embeds: [buildFrontsEmbed(await getHelldiversFronts())],
      });
    case ACTIONS.station:
      return interaction.editReply({
        embeds: [buildStationEmbed(await getHelldiversStation())],
      });
    default:
      return interaction.editReply({
        embeds: [buildOrdersEmbed(await getHelldiversStatus())],
      });
  }
}
