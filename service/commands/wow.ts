import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
} from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getWowProfile, suggestWowRealms } from '../business-logic/wow';
import { WowRegion, WowVersion } from '../integrations/types/battlenet.types';
import { buildWowEmbed } from './embeds/wow';
import { buildLinkRow } from './shared/link-row';

const VERSION_OPTION = 'version';
const CHARACTER_OPTION = 'character';
const REALM_OPTION = 'realm';
const REGION_OPTION = 'region';

export const data = new SlashCommandBuilder()
  .setName('wow')
  .setDescription(
    'Show a World of Warcraft character (retail or Forever): level, gear, Mythic+ and raids',
  )
  .addStringOption(option =>
    option
      .setName(VERSION_OPTION)
      .setDescription('Version of the game')
      .setRequired(true)
      .addChoices(
        { name: 'Retail (Midnight)', value: WowVersion.Retail },
        { name: 'Forever', value: WowVersion.Forever },
      ),
  )
  .addStringOption(option =>
    option
      .setName(CHARACTER_OPTION)
      .setDescription('Name of the character (in Forever, name and surname)')
      .setRequired(true),
  )
  .addStringOption(option =>
    option
      .setName(REALM_OPTION)
      .setDescription('Realm of the character (retail only)')
      .setAutocomplete(true),
  )
  .addStringOption(option =>
    option
      .setName(REGION_OPTION)
      .setDescription('Region (US by default)')
      .addChoices(
        { name: 'US (Américas)', value: WowRegion.Us },
        { name: 'EU (Europa)', value: WowRegion.Eu },
      ),
  );

/**
 * Reads the version the user chose.
 *
 * @param value - Value of the `version` option, if any.
 * @returns Forever when chosen, retail otherwise.
 */
const readVersion = (value: string | null): WowVersion =>
  value === String(WowVersion.Forever) ? WowVersion.Forever : WowVersion.Retail;

/**
 * Reads the region the user chose.
 *
 * @param value - Value of the `region` option, if any.
 * @returns EU when chosen, US otherwise.
 */
const readRegion = (value: string | null): WowRegion =>
  value === String(WowRegion.Eu) ? WowRegion.Eu : WowRegion.Us;

/**
 * Shows the character the user asked for.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed and, in retail, the buttons.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const { options } = interaction;
  const profile = await getWowProfile({
    version: readVersion(options.getString(VERSION_OPTION, true)),
    region: readRegion(options.getString(REGION_OPTION)),
    character: options.getString(CHARACTER_OPTION, true),
    realm: options.getString(REALM_OPTION) ?? undefined,
  });

  return interaction.editReply({
    embeds: [buildWowEmbed(profile)],
    components:
      profile.links.length > 0 ? [buildLinkRow(...profile.links)] : [],
  });
}

/**
 * Suggests the realms of the chosen region while the user types the realm.
 * Forever has no realms, so it suggests nothing there.
 *
 * @param interaction - The autocomplete request.
 */
export async function autocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  const focused = interaction.options.getFocused(true);
  const isForever =
    readVersion(interaction.options.getString(VERSION_OPTION)) ===
    WowVersion.Forever;

  if (focused.name !== REALM_OPTION || isForever) {
    await interaction.respond([]);
    return;
  }

  const realms = await suggestWowRealms(
    readRegion(interaction.options.getString(REGION_OPTION)),
    focused.value,
  );

  await interaction.respond(
    realms.map(realm => ({ name: realm.name, value: realm.slug })),
  );
}
