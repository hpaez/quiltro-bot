import { EmbedBuilder } from 'discord.js';
import { getWeather } from '../business-logic/weather';
import type { WeatherEmbedData } from '../business-logic/types/weather.types';
import { buildLinkRow } from './shared/link-row';
import { defineSearchCommand } from './shared/search-command';

/** Logo of Open-Meteo (PNG with transparency, from Brandfetch's CDN). */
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
      `${weather.emoji} El tiempo hoy en **${weather.cityName}** está ${weather.phrase}`,
    )
    .addFields(
      { name: '🌡️ Temperatura (máx / mín)', value: weather.temperature },
      { name: '🍃 Viento', value: weather.windSpeed, inline: true },
      { name: '💨 Ráfagas', value: weather.windGustSpeed, inline: true },
      {
        name: '☔ Prob. de lluvia',
        value: weather.precipitation,
        inline: true,
      },
      {
        name: '⛈️ Tormenta eléctrica',
        value: weather.thunderstorm,
        inline: true,
      },
      { name: '😎 Índice UV', value: weather.uvIndex },
    );

  if (weather.image) {
    embed.setImage(weather.image);
  }

  return embed;
}

/** The `/weather` slash command: today's weather in a city. */
export const { data, execute } = defineSearchCommand({
  name: 'weather',
  description:
    "Show today's weather for a city: temperature, wind, chance of rain and UV index",
  hint: 'City to check (e.g. Santiago)',
  reply: async term => {
    const weather = await getWeather(term);

    return {
      embeds: [buildWeatherEmbed(weather)],
      components: [
        buildLinkRow({
          emoji: '🌦️',
          label: 'Ver en AccuWeather',
          url: weather.weatherUrl,
        }),
      ],
    };
  },
});
