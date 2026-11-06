import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import { getWeather } from '../business-logic/weather';
import type { WeatherEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

/** Logo of Open-Meteo (PNG with transparency, from Brandfetch's CDN). */
const ICON_URL =
  'https://cdn.brandfetch.io/idwKuBsLbs/w/180/h/180/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1740803125139';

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

/**
 * Builds the button that opens the city on AccuWeather.
 *
 * @param weather - The weather, formatted by the business logic.
 * @returns The row with the link button.
 */
const buildWeatherLinkRow = (
  weather: WeatherEmbedData,
): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setEmoji('🌦️')
      .setLabel('Ver en AccuWeather')
      .setURL(weather.weatherUrl),
  );

/**
 * Looks up today's weather in a city on Open-Meteo.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const weather = await getWeather(getSearchTerm(interaction));

  return interaction.editReply({
    embeds: [buildWeatherEmbed(weather)],
    components: [buildWeatherLinkRow(weather)],
  });
}
