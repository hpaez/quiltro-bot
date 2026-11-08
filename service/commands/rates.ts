import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { convertCurrency, getRates } from '../business-logic/rates';
import { Currency } from '../business-logic/types/rates.types';
import { UserError } from '../helper/errors';
import { buildConversionEmbed, buildRatesEmbed } from './embeds/rates';

const AMOUNT_OPTION = 'amount';
const FROM_OPTION = 'from';
const TO_OPTION = 'to';

/** Biggest amount accepted, so the math never leaves the range of exact numbers. */
const MAX_AMOUNT = 1_000_000_000_000;

/** Currencies the options offer; the value is what Discord sends us. */
const CURRENCY_CHOICES = [
  { name: 'Chilean peso (CLP)', value: Currency.Clp },
  { name: 'US dollar (USD)', value: Currency.Usd },
  { name: 'Euro (EUR)', value: Currency.Eur },
  { name: 'Unidad de Fomento (UF)', value: Currency.Uf },
  { name: 'Unidad Tributaria Mensual (UTM)', value: Currency.Utm },
];

/** Definition of the `/rates` slash command. */
export const data = new SlashCommandBuilder()
  .setName('rates')
  .setDescription(
    'Chilean indicators (UF, dollar, euro, UTM) and a currency converter',
  )
  .addNumberOption(option =>
    option
      .setName(AMOUNT_OPTION)
      .setDescription('Amount to convert (leave empty to see the indicators)')
      .setMinValue(0)
      .setMaxValue(MAX_AMOUNT),
  )
  .addStringOption(option =>
    option
      .setName(FROM_OPTION)
      .setDescription('Currency of the amount (USD by default)')
      .addChoices(...CURRENCY_CHOICES),
  )
  .addStringOption(option =>
    option
      .setName(TO_OPTION)
      .setDescription('Currency to convert to (CLP by default)')
      .addChoices(...CURRENCY_CHOICES),
  );

/**
 * Reads a currency option.
 *
 * @param interaction - The command interaction.
 * @param name - Name of the option.
 * @returns The currency chosen, or `undefined` when the user left it empty.
 */
const readCurrency = (
  interaction: ChatInputCommandInteraction,
  name: string,
): Currency | undefined => {
  const value = interaction.options.getString(name);
  return Object.values(Currency).find(currency => currency === value);
};

/**
 * Shows the Chilean indicators, or converts an amount when one is given.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 * @throws {UserError} When a currency is chosen without an amount to convert.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const amount = interaction.options.getNumber(AMOUNT_OPTION);
  const from = readCurrency(interaction, FROM_OPTION);
  const to = readCurrency(interaction, TO_OPTION);

  if (amount === null) {
    if (from || to) {
      throw new UserError(
        '💱 Para convertir necesito el monto: escríbelo en la opción `amount`.',
      );
    }
    return interaction.editReply({
      embeds: [buildRatesEmbed(await getRates())],
    });
  }

  const conversion = await convertCurrency(
    amount,
    from ?? Currency.Usd,
    to ?? Currency.Clp,
  );
  return interaction.editReply({ embeds: [buildConversionEmbed(conversion)] });
}
