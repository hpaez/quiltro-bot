import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getAirQuality } from '../../business-logic/air-quality';
import { getSearchTerm, SEARCH_OPTION } from '../options';
import { buildAirQualityEmbed, buildAirQualityLinkRow } from './embeds';

/** Definition of the `/airquality` slash command. */
export const data = new SlashCommandBuilder()
  .setName('airquality')
  .setDescription(
    'Show how the air is in a city of Chile, from the official SINCA stations',
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('City or commune of Chile (e.g. Santiago)')
      .setRequired(true),
  );

/**
 * Shows the latest air quality measurements near a city of Chile.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const airQuality = await getAirQuality(getSearchTerm(interaction));

  const linkRow = buildAirQualityLinkRow(airQuality);

  return interaction.editReply({
    embeds: [buildAirQualityEmbed(airQuality)],
    components: linkRow ? [linkRow] : [],
  });
}
