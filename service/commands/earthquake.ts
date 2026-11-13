import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getLatestEarthquakes } from '../business-logic/earthquake';
import { EarthquakeSource } from '../integrations/types/earthquake.types';
import { buildEarthquakesEmbed } from './embeds/earthquake';

const SOURCE_OPTION = 'source';
const MIN_MAGNITUDE_OPTION = 'min_magnitude';
const MAX_MAGNITUDE = 9.9;

export const data = new SlashCommandBuilder()
  .setName('earthquake')
  .setDescription('The 5 latest earthquakes, from the USGS or the Chilean CSN')
  .addStringOption(option =>
    option
      .setName(SOURCE_OPTION)
      .setDescription('Where to read them from (USGS by default)')
      .addChoices(
        {
          name: 'USGS (Servicio Geológico de EE. UU.)',
          value: EarthquakeSource.Usgs,
        },
        {
          name: 'CSN (Centro Sismológico Nacional Chile)',
          value: EarthquakeSource.Csn,
        },
      ),
  )
  .addNumberOption(option =>
    option
      .setName(MIN_MAGNITUDE_OPTION)
      .setDescription('Smallest magnitude to show (4.5 USGS, 3 CSN by default)')
      .setMinValue(0)
      .setMaxValue(MAX_MAGNITUDE),
  );

/**
 * Shows the latest earthquakes of the chosen source.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const source =
    interaction.options.getString(SOURCE_OPTION) === EarthquakeSource.Csn
      ? EarthquakeSource.Csn
      : EarthquakeSource.Usgs;
  const minMagnitude =
    interaction.options.getNumber(MIN_MAGNITUDE_OPTION) ?? undefined;

  return interaction.editReply({
    embeds: [
      buildEarthquakesEmbed(await getLatestEarthquakes(source, minMagnitude)),
    ],
  });
}
