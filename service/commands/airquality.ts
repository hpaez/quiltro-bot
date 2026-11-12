import { getAirQuality } from '../business-logic/air-quality';
import { buildAirQualityEmbed } from './embeds/airquality';
import { defineSearchCommand } from './shared/search-command';

export const { data, execute } = defineSearchCommand({
  name: 'airquality',
  description:
    'Show how the air is in a city, estimated by the Open-Meteo air quality model',
  hint: 'City or commune (e.g. Santiago)',
  reply: async term => ({
    embeds: [buildAirQualityEmbed(await getAirQuality(term))],
  }),
});
