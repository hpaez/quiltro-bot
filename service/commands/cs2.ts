import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getCs2Profile } from '../business-logic/cs2';
import { Cs2Source } from '../business-logic/types/cs2.types';
import { buildCs2Embed } from './embeds/cs2';
import { buildLinkRow } from './shared/link-row';

const SOURCE_OPTION = 'source';
const PLAYER_OPTION = 'player';

export const data = new SlashCommandBuilder()
  .setName('cs2')
  .setDescription(
    'Show the Premier rating (Leetify) or FACEIT level and stats of a CS2 player',
  )
  .addStringOption(option =>
    option
      .setName(SOURCE_OPTION)
      .setDescription('Where to read the player from')
      .setRequired(true)
      .addChoices(
        { name: 'Premier (Leetify)', value: Cs2Source.Premier },
        { name: 'FACEIT', value: Cs2Source.Faceit },
      ),
  )
  .addStringOption(option =>
    option
      .setName(PLAYER_OPTION)
      .setDescription(
        'Steam profile link, custom name or SteamID64 (or FACEIT nickname)',
      )
      .setRequired(true),
  );

/**
 * Shows the player the user asked for.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed and the buttons.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const source =
    interaction.options.getString(SOURCE_OPTION, true) ===
    String(Cs2Source.Faceit)
      ? Cs2Source.Faceit
      : Cs2Source.Premier;
  const profile = await getCs2Profile(
    source,
    interaction.options.getString(PLAYER_OPTION, true),
  );

  return interaction.editReply({
    embeds: [buildCs2Embed(profile)],
    components: [buildLinkRow(...profile.links)],
  });
}
