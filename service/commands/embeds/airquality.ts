import { EmbedBuilder } from 'discord.js';
import { t } from '../../i18n/i18n';
import type { AirQualityEmbedData } from '../../business-logic/types/air-quality.types';

/**
 * Builds the embed with the air quality of a place.
 *
 * @param data - The estimate, from the business logic.
 * @returns The embed ready to be sent.
 */
export const buildAirQualityEmbed = (data: AirQualityEmbedData): EmbedBuilder =>
  new EmbedBuilder()
    .setColor(data.color)
    .setTitle(t({ id: 'airQuality.title', params: { place: data.place } }))
    .setDescription(
      `${data.description}\n${t({ id: 'airQuality.estimatedAt', params: { time: data.measuredAt } })}`,
    )
    .addFields(
      data.pollutants.map(pollutant => ({
        name: pollutant.title,
        value: pollutant.value,
        inline: true,
      })),
    )
    .setFooter({ text: data.source });
