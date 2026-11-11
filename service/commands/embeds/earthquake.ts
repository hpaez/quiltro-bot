import { EmbedBuilder } from 'discord.js';
import type { EarthquakesEmbedData } from '../../business-logic/types/earthquake.types';

const COLOR_MILD = 0x2ecc71;
const COLOR_MODERATE = 0xf1c40f;
const COLOR_STRONG = 0xe67e22;
const COLOR_MAJOR = 0xe74c3c;

/**
 * Picks the color of the embed from the biggest magnitude.
 *
 * @param magnitude - The biggest magnitude of the list.
 * @returns The color.
 */
function colorOf(magnitude: number): number {
  if (magnitude < 4) {
    return COLOR_MILD;
  }
  if (magnitude < 5) {
    return COLOR_MODERATE;
  }
  return magnitude < 6 ? COLOR_STRONG : COLOR_MAJOR;
}

/**
 * Builds the embed with the latest earthquakes.
 *
 * @param data - The earthquakes, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildEarthquakesEmbed(
  data: EarthquakesEmbedData,
): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(colorOf(data.maxMagnitude))
    .setTitle(`🌋 ${data.title}`)
    .addFields(
      data.items.map(item => ({
        name: item.title,
        value: item.lines.join('\n'),
      })),
    )
    .setFooter({ text: data.source })
    .setTimestamp();
}
