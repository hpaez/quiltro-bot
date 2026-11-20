import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getCheapestFuel } from '../business-logic/fuel';
import { buildFuelEmbed } from './embeds/fuel';
import { respondWithCommunes } from './shared/commune-autocomplete';
import { buildLinkRow } from './shared/link-row';
import { t } from '../i18n/i18n';

const COMMUNE_OPTION = 'commune';
const BENCINA_EN_LINEA_URL = 'https://www.bencinaenlinea.cl/';

export const data = new SlashCommandBuilder()
  .setName('fuel')
  .setDescription(
    'The 3 cheapest gas stations of a commune for 93, 95, 97, diesel and kerosene',
  )
  .addStringOption(option =>
    option
      .setName(COMMUNE_OPTION)
      .setDescription('Commune of Chile (e.g. Vallenar)')
      .setRequired(true)
      .setAutocomplete(true),
  );

/**
 * Shows the cheapest gas stations of the commune for each fuel.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const ranking = await getCheapestFuel(
    interaction.options.getString(COMMUNE_OPTION, true),
  );

  return interaction.editReply({
    embeds: [buildFuelEmbed(ranking)],
    components: [
      buildLinkRow({
        emoji: '⛽',
        label: t({
          id: 'common.viewOn',
          params: { site: 'Bencina en Línea' },
        }),
        url: BENCINA_EN_LINEA_URL,
      }),
    ],
  });
}

export const autocomplete = respondWithCommunes;
