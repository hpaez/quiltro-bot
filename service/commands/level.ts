import type { ChatInputCommandInteraction } from 'discord.js';
import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import {
  getLeaderboard,
  getRankCard,
  levelsEnabled,
  resetLevels,
  setLevelsEnabled,
} from '../business-logic/levels';
import { UserError } from '../helper/errors';
import { buildLeaderboardEmbed, buildRankEmbed } from './embeds/community';
import { requireGuild, requirePermission } from './shared/guild';

const USER_OPTION = 'user';
const TOP_SIZE = 10;

/** Definition of the `/level` slash command. */
export const data = new SlashCommandBuilder()
  .setName('level')
  .setDescription('XP and levels of the server, earned by chatting')
  .addSubcommand(subcommand =>
    subcommand
      .setName('rank')
      .setDescription('See the level of a member')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Member (you by default)'),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand.setName('top').setDescription('The members with the most XP'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('enable')
      .setDescription('Start giving XP for messages (managers only)'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('disable')
      .setDescription(
        'Stop giving XP; the XP already earned is kept (managers only)',
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('reset')
      .setDescription('Erase the XP of everybody (managers only)'),
  );

/**
 * Shows the levels, or turns them on and off.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  const subcommand = interaction.options.getSubcommand();

  if (
    subcommand === 'enable' ||
    subcommand === 'disable' ||
    subcommand === 'reset'
  ) {
    requirePermission(interaction, PermissionFlagsBits.ManageGuild);

    if (subcommand === 'reset') {
      const members = resetLevels(guild.id);
      return interaction.editReply(`🧹 Borré el XP de ${members} miembros.`);
    }
    setLevelsEnabled(guild.id, subcommand === 'enable');
    return interaction.editReply(
      subcommand === 'enable'
        ? '🏅 Listo: desde ahora los mensajes dan XP (uno cada minuto por persona).'
        : '⏸️ Dejé de dar XP. Lo ganado hasta ahora se conserva.',
    );
  }

  if (!levelsEnabled(guild.id)) {
    throw new UserError(
      '🏅 Los niveles están apagados en este servidor. Quien lo administra puede activarlos con `/level enable`.',
    );
  }

  if (subcommand === 'top') {
    return interaction.editReply({
      embeds: [
        buildLeaderboardEmbed(getLeaderboard(guild.id, TOP_SIZE), guild.name),
      ],
    });
  }

  const user = interaction.options.getUser(USER_OPTION) ?? interaction.user;
  const card = getRankCard(guild.id, user.id);
  if (!card) {
    throw new UserError(
      `🏅 **${user.displayName}** todavía no tiene XP. Hay que conversar un poco.`,
    );
  }

  return interaction.editReply({
    embeds: [buildRankEmbed(card, user.displayName, user.displayAvatarURL())],
  });
}
