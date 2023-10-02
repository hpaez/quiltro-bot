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
      .setName('search')
      .setDescription('Write your city to search on AccuWeather')
      .setRequired(true),
  );

export async function execute(interaction: CommandInteraction) {
  const searchCity = interaction.options.get('search')?.value?.toString() ?? '';
  const {
    title,
    cityName,
    phrase,
    temperature,
    windSpeed,
    windGustSpeed,
    precipitation,
    thunderstorm,
    uvIndex,
    poster,
    website,
  } = await weatherBusinessLogic(searchCity);

  const weatherEmbed = new EmbedBuilder()
    .setColor(0x0099ff)
    .setTitle(title)
    .setURL(website)
    .setAuthor({
      name: 'AccuWeather',
      iconURL:
        'https://www.vhv.rs/dpng/d/593-5930290_accuweather-icon-accuweather-logo-hd-png-download.png',
      url: 'https://accuweather.com/',
    })
    .setDescription(`El tiempo en ${cityName} es ${phrase}`)
    .addFields(
      { name: 'Temperatura (Día/Noche)', value: `${temperature}` },
      { name: 'Viento', value: windSpeed, inline: true },
      { name: 'Ráfaga de viento', value: windGustSpeed, inline: true },
      {
        name: 'Probabilidad de precipitación',
        value: precipitation,
        inline: true,
      },
      { name: '\u200B', value: '\u200B' },
      { name: 'Probabilidad de tormetas', value: thunderstorm, inline: true },
      { name: 'Índice UV', value: uvIndex, inline: true },
    )
    .setImage(poster);

  return interaction.reply({ embeds: [weatherEmbed] });
}
