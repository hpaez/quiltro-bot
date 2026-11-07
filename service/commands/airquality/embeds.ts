import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type { AirQualityEmbedData } from '../../business-logic/embed.types';

/**
 * Builds the embed with the air quality of a place.
 *
 * @param data - The measurements, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildAirQualityEmbed(data: AirQualityEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(data.color)
    .setTitle(`🌬️ Calidad del aire · ${data.place}`)
    .setURL(data.url)
    .setDescription(
      `${data.description}\n🕒 Última medición ${data.measuredAt}`,
    )
    .addFields(
      data.pollutants.map(pollutant => ({
        name: pollutant.title,
        value: pollutant.value,
        inline: true,
      })),
    )
    .setFooter({ text: data.source });
}

/**
 * Builds the button that opens the station on SINCA.
 *
 * @param data - The measurements, from the business logic.
 * @returns The row with the link button.
 */
export const buildAirQualityLinkRow = (
  data: AirQualityEmbedData,
): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setEmoji('🌬️')
      .setLabel('Ver en SINCA')
      .setURL(data.url),
  );
