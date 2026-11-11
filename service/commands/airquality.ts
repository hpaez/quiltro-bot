import { getAirQuality } from '../business-logic/air-quality';
import { defineSearchCommand } from './shared/search-command';
import {
  buildAirQualityEmbed,
  buildAirQualityLinkRow,
} from './embeds/airquality';

export const { data, execute } = defineSearchCommand({
  name: 'airquality',
  description:
    'Show how the air is in a city of Chile, from the official SINCA stations',
  hint: 'City or commune of Chile (e.g. Santiago)',
  reply: async term => {
    const airQuality = await getAirQuality(term);
    const linkRow = buildAirQualityLinkRow(airQuality);

    return {
      embeds: [buildAirQualityEmbed(airQuality)],
      components: linkRow ? [linkRow] : [],
    };
  },
});
