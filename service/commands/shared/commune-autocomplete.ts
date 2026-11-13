import type {
  ApplicationCommandOptionChoiceData,
  AutocompleteInteraction,
} from 'discord.js';
import { suggestCommunes } from '../../helper/communes';

/**
 * Builds the suggestions shown while the user types a commune: the name and its
 * region, so communes with similar names can be told apart.
 *
 * @param typed - What the user has typed so far.
 * @returns The choices, whose value is the official name of the commune.
 */
export const communeChoices = (
  typed: string,
): ApplicationCommandOptionChoiceData<string>[] =>
  suggestCommunes(typed).map(commune => ({
    name: `${commune.name} · ${commune.region}`,
    value: commune.name,
  }));

/**
 * Suggests the communes of Chile while the user types the option that has the
 * focus. Any text can still be sent, so other cities keep working.
 *
 * @param interaction - The autocomplete request.
 */
export async function respondWithCommunes(
  interaction: AutocompleteInteraction,
): Promise<void> {
  await interaction.respond(communeChoices(interaction.options.getFocused()));
}
