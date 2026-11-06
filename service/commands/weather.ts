import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getWeather } from '../business-logic/weather';
import type { WeatherEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

/** Definition of the `/weather` slash command. */
export const data = new SlashCommandBuilder()
  .setName('weather')
  .setDescription(
    "Show today's weather for a city: temperature, wind, chance of rain and UV index",
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('City to check (e.g. Santiago)')
      .setRequired(true),
  );

/**
 * Builds the embed with today's weather in a city.
 *
 * @param weather - The weather, formatted by the business logic.
 * @returns The embed ready to be sent.
 */
function buildWeatherEmbed(weather: WeatherEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xf05514)
    .setURL(weather.website)
    .setAuthor({ name: 'Open-Meteo', url: 'https://open-meteo.com/' })
    .setDescription(
      `El tiempo hoy en ${weather.cityName} está ${weather.phrase}`,
    )
    .addFields(
      { name: 'Temperatura (Día/Noche)', value: weather.temperature },
      { name: 'Viento', value: weather.windSpeed, inline: true },
      { name: 'Ráfaga de viento', value: weather.windGustSpeed, inline: true },
      {
        name: 'Prob. de precipitación',
        value: weather.precipitation,
        inline: true,
      },
      { name: 'Tormenta eléctrica', value: weather.thunderstorm, inline: true },
      { name: 'Índice UV', value: weather.uvIndex },
    );
}

/**
 * Looks up today's weather in a city on Open-Meteo.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const weather = await getWeather(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildWeatherEmbed(weather)] });
}
