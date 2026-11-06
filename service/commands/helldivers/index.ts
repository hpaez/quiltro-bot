import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  getHelldiversDispatches,
  getHelldiversFronts,
  getHelldiversStation,
  getHelldiversStatus,
} from '../../business-logic/helldivers';
import {
  buildDispatchesEmbed,
  buildFrontsEmbed,
  buildOrdersEmbed,
  buildStationEmbed,
} from './embeds';

/** Definition of the `/helldivers` slash command. */
export const data = new SlashCommandBuilder()
  .setName('helldivers')
  .setDescription('Follow the galactic war of Helldivers 2')
  .addSubcommand(subcommand =>
    subcommand
      .setName('orders')
      .setDescription(
        'Show the active Major Orders, their objectives and the players online',
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('campaigns')
      .setDescription('Show the busiest fronts and how the liberation goes'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('dispatches')
      .setDescription('Show the latest messages of High Command'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('station')
      .setDescription('Show the Democracy Space Station and its actions'),
  );

/**
 * Answers the subcommand the user chose with its own embed.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  switch (interaction.options.getSubcommand(true)) {
    case 'campaigns':
      return interaction.editReply({
        embeds: [buildFrontsEmbed(await getHelldiversFronts())],
      });
    case 'dispatches':
      return interaction.editReply({
        embeds: [buildDispatchesEmbed(await getHelldiversDispatches())],
      });
    case 'station':
      return interaction.editReply({
        embeds: [buildStationEmbed(await getHelldiversStation())],
      });
    default:
      return interaction.editReply({
        embeds: [buildOrdersEmbed(await getHelldiversStatus())],
      });
  }
}
