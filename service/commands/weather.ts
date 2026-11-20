import { EmbedBuilder } from 'discord.js';
import { getWeather } from '../business-logic/weather';
import type { WeatherEmbedData } from '../business-logic/types/weather.types';
import { respondWithCommunes } from './shared/commune-autocomplete';
import { buildLinkRow } from './shared/link-row';
import { defineSearchCommand } from './shared/search-command';
import { t } from '../i18n/i18n';

const ICON_URL =
  'https://cdn.brandfetch.io/idwKuBsLbs/w/180/h/180/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1740803125139';

/**
 * Builds the embed with today's weather in a city.
 *
 * @param weather - The weather, formatted by the business logic.
 * @returns The embed ready to be sent.
 */
function buildWeatherEmbed(weather: WeatherEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(weather.color)
    .setURL(weather.website)
    .setAuthor({
      name: 'Open-Meteo',
      iconURL: ICON_URL,
      url: 'https://open-meteo.com/',
    })
    .setDescription(
      t({
        id: 'weather.summary',
        params: {
          emoji: weather.emoji,
          city: weather.cityName,
          phrase: weather.phrase,
        },
      }),
    )
    .addFields(
      { name: t({ id: 'weather.temperature' }), value: weather.temperature },
      {
        name: t({ id: 'weather.wind' }),
        value: weather.windSpeed,
        inline: true,
      },
      {
        name: t({ id: 'weather.gusts' }),
        value: weather.windGustSpeed,
        inline: true,
      },
      {
        name: t({ id: 'weather.rainChance' }),
        value: weather.precipitation,
        inline: true,
      },
      {
        name: t({ id: 'weather.thunderstorm' }),
        value: weather.thunderstorm,
        inline: true,
      },
      { name: t({ id: 'weather.uvIndex' }), value: weather.uvIndex },
    );

  if (weather.image) {
    embed.setImage(weather.image);
  }

  return embed;
}

export const { data, execute, autocomplete } = defineSearchCommand({
  name: 'weather',
  description:
    "Show today's weather for a city: temperature, wind, chance of rain and UV index",
  hint: 'City or commune (e.g. Santiago)',
  autocomplete: respondWithCommunes,
  reply: async term => {
    const weather = await getWeather(term);

    return {
      embeds: [buildWeatherEmbed(weather)],
      components: [
        buildLinkRow({
          emoji: '🌦️',
          label: t({ id: 'common.viewOn', params: { site: 'AccuWeather' } }),
          url: weather.weatherUrl,
        }),
      ],
    };
  },
});
