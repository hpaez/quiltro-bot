import { EmbedBuilder } from 'discord.js';
import type {
  ConversionEmbedData,
  RatesEmbedData,
} from '../../business-logic/types/rates.types';
import { t } from '../../i18n/i18n';

const COLOR = 0xd52b1e;

/**
 * Builds the embed with the Chilean indicators.
 *
 * @param data - UF, dollar, euro and UTM, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildRatesEmbed(data: RatesEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: t({ id: 'rates.author' }) })
    .setTitle(t({ id: 'rates.title' }))
    .addFields(
      data.rates.map(rate => ({
        name: rate.name,
        value: t({
          id: 'rates.value',
          params: { value: rate.value, date: rate.date },
        }),
        inline: true,
      })),
    )
    .setFooter({ text: t({ id: 'rates.source' }) });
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
    .setAuthor({ name: t({ id: 'rates.converter' }) })
    .setDescription(
      [
        `### ${data.from} = ${data.to}`,
        `-# ${data.rate}${data.date ? ` · ${t({ id: 'rates.valuesAt', params: { date: data.date } })}` : ''}`,
      ].join('\n'),
    )
    .setFooter({ text: t({ id: 'rates.source' }) });
}
