import { EmbedBuilder } from 'discord.js';
import type {
  ConversionEmbedData,
  RatesEmbedData,
} from '../../business-logic/types/rates.types';

const COLOR = 0xd52b1e;
const SOURCE = 'Fuente: mindicador.cl (Banco Central de Chile y SII)';
const DISCLAIMER =
  'El dólar observado es referencial: en bancos y casas de cambio el valor puede variar.';

/**
 * Builds the embed with the Chilean indicators.
 *
 * @param data - UF, dollar, euro and UTM, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildRatesEmbed(data: RatesEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: 'Indicadores económicos de Chile' })
    .setTitle('🇨🇱 Indicadores de hoy')
    .addFields(
      data.rates.map(rate => ({
        name: rate.name,
        value: `**${rate.value}**\nal ${rate.date}`,
        inline: true,
      })),
    )
    .setFooter({ text: `${SOURCE}\n${DISCLAIMER}` });
}

/**
 * Builds the embed with the result of a conversion.
 *
 * @param data - The converted amount, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildConversionEmbed(data: ConversionEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: 'Conversor de monedas' })
    .setDescription(
      [
        `### ${data.from} = ${data.to}`,
        `-# ${data.rate}${data.date ? ` · valores al ${data.date}` : ''}`,
      ].join('\n'),
    )
    .setFooter({ text: `${SOURCE}\n${DISCLAIMER}` });
}
