import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getDomainInfo } from '../business-logic/domain';
import { buildDomainEmbed, buildDomainRow } from './embeds/domain';

const NAME_OPTION = 'name';
const MAX_INPUT_LENGTH = 300;

/** Definition of the `/domain` slash command. */
export const data = new SlashCommandBuilder()
  .setName('domain')
  .setDescription(
    'Info about a domain: registry, DNS records and TLS certificate',
  )
  .addStringOption(option =>
    option
      .setName(NAME_OPTION)
      .setDescription('Domain to look up (example.com; a full link also works)')
      .setRequired(true)
      .setMaxLength(MAX_INPUT_LENGTH),
  );

/**
 * Shows the registry data, DNS records and certificate of a domain.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 * @throws {UserError} When the text is not a domain.
 * @throws {NotFoundError} When the domain does not exist.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const domain = await getDomainInfo(
    interaction.options.getString(NAME_OPTION, true),
  );

  return interaction.editReply({
    embeds: [buildDomainEmbed(domain)],
    components: [buildDomainRow(domain)],
  });
}
