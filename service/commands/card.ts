import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  BANK_NAMES,
  getBankBinList,
  getBinInfo,
  getTestCards,
} from '../business-logic/card';
import type { CardEmbedData } from '../business-logic/types/card.types';
import { TestCardProvider } from '../business-logic/types/card.types';
import { ChileanBank } from '../integrations/types/freebinchecker.types';
import { buildCardEmbed } from './embeds/card';

const BIN_SUBCOMMAND = 'bin';
const BANK_SUBCOMMAND = 'bank';
const TEST_SUBCOMMAND = 'test';
const NUMBER_OPTION = 'number';
const BANK_OPTION = 'bank';
const PROVIDER_OPTION = 'provider';
const BANKS: readonly string[] = Object.values(ChileanBank);
const PROVIDERS: readonly string[] = Object.values(TestCardProvider);

export const ephemeral = true;

export const data = new SlashCommandBuilder()
  .setName('card')
  .setDescription(
    'Card tools: what a BIN is, the BINs of a Chilean bank and official test cards',
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(BIN_SUBCOMMAND)
      .setDescription(
        'Network, type, bank and country of the first digits of a card',
      )
      .addStringOption(option =>
        option
          .setName(NUMBER_OPTION)
          .setDescription('The first 6 to 8 digits (never the whole number)')
          .setRequired(true)
          .setMinLength(6)
          // 8 digits and a space or dash: a whole card number does not fit.
          .setMaxLength(9),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(BANK_SUBCOMMAND)
      .setDescription('The BINs of a Chilean bank')
      .addStringOption(option =>
        option
          .setName(BANK_OPTION)
          .setDescription('The bank')
          .setRequired(true)
          .addChoices(
            ...Object.values(ChileanBank).map(bank => ({
              name: BANK_NAMES[bank],
              value: bank,
            })),
          ),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(TEST_SUBCOMMAND)
      .setDescription(
        'Official test cards of a payment provider (sandbox only)',
      )
      .addStringOption(option =>
        option
          .setName(PROVIDER_OPTION)
          .setDescription('The payment provider')
          .setRequired(true)
          .addChoices(
            { name: 'Transbank (Webpay)', value: TestCardProvider.Transbank },
            { name: 'Stripe', value: TestCardProvider.Stripe },
          ),
      ),
  );

/**
 * Runs the subcommand the user chose.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns What to show.
 * @throws {Error} When the subcommand or its option is not known.
 */
async function runSubcommand(
  interaction: ChatInputCommandInteraction,
): Promise<CardEmbedData> {
  const { options } = interaction;
  const subcommand = options.getSubcommand();

  if (subcommand === BIN_SUBCOMMAND) {
    return getBinInfo(options.getString(NUMBER_OPTION, true));
  }
  if (subcommand === BANK_SUBCOMMAND) {
    const bank = options.getString(BANK_OPTION, true);
    if (!BANKS.includes(bank)) {
      throw new Error(`Unknown bank: ${bank}`);
    }
    return getBankBinList(bank as ChileanBank);
  }
  if (subcommand === TEST_SUBCOMMAND) {
    const provider = options.getString(PROVIDER_OPTION, true);
    if (!PROVIDERS.includes(provider)) {
      throw new Error(`Unknown provider: ${provider}`);
    }
    return getTestCards(provider as TestCardProvider);
  }
  throw new Error(`Unknown /card subcommand: ${subcommand}`);
}

/**
 * Answers `/card bin`, `/card bank` or `/card test`.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  return interaction.editReply({
    embeds: [buildCardEmbed(await runSubcommand(interaction))],
  });
}
