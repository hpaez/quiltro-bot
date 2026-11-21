import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ApplicationIntegrationType,
  InteractionContextType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { getGuildLanguage, setGuildLanguage } from '../business-logic/language';
import { t, withLanguage } from '../i18n/i18n';
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_LIST,
  parseLanguage,
} from '../i18n/languages';
import { requireGuild, requirePermission } from './shared/guild';

const LANGUAGE_OPTION = 'language';

export const data = new SlashCommandBuilder()
  .setName('config')
  .setDescription(
    'Settings of Quiltro in this server (leave it empty to see the current ones)',
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .addStringOption(option =>
    option
      .setName(LANGUAGE_OPTION)
      .setDescription('Language Quiltro answers in on this server')
      .addChoices(
        ...LANGUAGE_LIST.map(info => ({
          name: `${info.emoji} ${info.label}`,
          value: info.language,
        })),
      ),
  );

export const ephemeral = true;

/**
 * Shows the settings of the server, or changes those given as options. Only who can manage the
 * server changes them, and the answer already comes in the new language.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  const chosen = parseLanguage(
    interaction.options.getString(LANGUAGE_OPTION) ?? undefined,
  );

  if (!chosen) {
    const info = LANGUAGES[getGuildLanguage(guild.id) ?? DEFAULT_LANGUAGE];
    return interaction.editReply(
      t({
        id: 'config.languageCurrent',
        params: { emoji: info.emoji, label: info.label },
      }),
    );
  }

  requirePermission(interaction, PermissionFlagsBits.ManageGuild);
  setGuildLanguage({ guildId: guild.id, language: chosen });

  const info = LANGUAGES[chosen];
  return withLanguage({
    language: chosen,
    run: () =>
      interaction.editReply(
        t({
          id: 'config.languageChanged',
          params: { emoji: info.emoji, label: info.label },
        }),
      ),
  });
}
