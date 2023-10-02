import {
  CommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
} from 'discord.js';
import weatherBusinessLogic from '../business-logic/accuweather';

export const data = new SlashCommandBuilder()
  .setName('weather')
  .setDescription('Search a weather in your city')
  .addStringOption(option =>
    option
      .setName('City Name')
      .setDescription('Write your city to search on AccuWeather')
      .setRequired(true),
  );

export async function execute(interaction: CommandInteraction) {
  const searchCity = interaction.options.get('search')?.value?.toString() ?? '';
  const {
    cityName,
    phrase,
    temperature,
    windSpeed,
    windGustSpeed,
    precipitation,
    thunderstorm,
    uvIndex,
    website,
  } = await weatherBusinessLogic(searchCity);

  const weatherEmbed = new EmbedBuilder()
    .setColor(0xf05514)
    .setURL(website)
    .setAuthor({
      name: 'AccuWeather',
      iconURL:
        'https://www.vhv.rs/dpng/d/593-5930290_accuweather-icon-accuweather-logo-hd-png-download.png',
      url: 'https://accuweather.com/',
    })
    .setDescription(`El tiempo en ${cityName} esta ${phrase}`)
    .addFields({
      name: 'Temperatura (Día/Noche)',
      value: `${temperature}`,
      inline: false,
    })
    .addFields({ name: 'Viento', value: windSpeed, inline: true })
    .addFields({ name: 'Ráfaga de viento', value: windGustSpeed, inline: true })
    .addFields({
      name: 'Prob. de precipitación',
      value: precipitation,
      inline: true,
    })
    .addFields({ name: 'Prob. de tormetas', value: thunderstorm, inline: true })
    .addFields({ name: 'Índice UV', value: uvIndex, inline: false });

  return interaction.reply({ embeds: [weatherEmbed] });
}
