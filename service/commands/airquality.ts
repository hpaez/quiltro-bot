import { getAirQuality } from '../business-logic/air-quality';
import { buildAirQualityEmbed } from './embeds/airquality';
import { respondWithCommunes } from './shared/commune-autocomplete';
import { defineSearchCommand } from './shared/search-command';

export const { data, execute, autocomplete } = defineSearchCommand({
  name: 'airquality',
  description:
    'Show how the air is in a city, estimated by the Open-Meteo air quality model',
  hint: 'City or commune (e.g. Santiago)',
  autocomplete: respondWithCommunes,
  reply: async term => ({
    embeds: [buildAirQualityEmbed(await getAirQuality(term))],
  }),
});
