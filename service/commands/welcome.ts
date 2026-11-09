import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { roleProblem } from '../business-logic/roles';
import {
  clearWelcome,
  getWelcomeSettings,
  MAX_WELCOME_LENGTH,
  updateWelcomeSettings,
} from '../business-logic/welcome';
import { UserError } from '../helper/errors';
import { config } from '../helper/config';
import { buildWelcomeEmbed } from './embeds/community';
import {
  botPositionIn,
  requireGuild,
  requirePermission,
  toRoleInfo,
} from './shared/guild';

const CHANNEL_OPTION = 'channel';
const MESSAGE_OPTION = 'message';
const ROLE_OPTION = 'role';

/** Definition of the `/welcome` slash command. */
export const data = new SlashCommandBuilder()
  .setName('welcome')
  .setDescription('Welcome new members with a message and an automatic role')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(subcommand =>
    subcommand
      .setName('set')
      .setDescription(
        'Choose where to welcome, what to say and which role to give',
      )
      .addChannelOption(option =>
        option
          .setName(CHANNEL_OPTION)
          .setDescription('Channel where the welcome goes')
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement,
          ),
      )
      .addStringOption(option =>
        option
          .setName(MESSAGE_OPTION)
          .setDescription('Text: use {user}, {server} and {count} (members)')
          .setMaxLength(MAX_WELCOME_LENGTH),
      )
      .addRoleOption(option =>
        option
          .setName(ROLE_OPTION)
          .setDescription('Role that every new member gets'),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('show')
      .setDescription('See how new members are welcomed'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('off')
      .setDescription('Stop welcoming and giving the role'),
  );

/**
 * Sets up, shows or turns off the welcome of the server.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageGuild);

  const subcommand = interaction.options.getSubcommand();
  if (subcommand === 'off') {
    clearWelcome(guild.id);
    return interaction.editReply(
      '👋 Listo: ya no doy la bienvenida ni el rol automático.',
    );
  }

  if (subcommand === 'set') {
    const channel = interaction.options.getChannel(CHANNEL_OPTION);
    const message = interaction.options.getString(MESSAGE_OPTION);
    const role = interaction.options.getRole(ROLE_OPTION);
    if (!channel && !message && !role) {
      throw new UserError(
        '✏️ Dime al menos qué cambiar: el canal, el mensaje o el rol.',
      );
    }

    if (role) {
      const known = guild.roles.cache.get(role.id);
      const problem = known
        ? roleProblem(toRoleInfo(known), botPositionIn(guild))
        : '🔍 No encuentro ese rol en el servidor.';
      if (problem) throw new UserError(problem);
    }
    updateWelcomeSettings(guild.id, {
      channelId: channel?.id,
      message,
      roleId: role?.id,
    });
  }

  return interaction.editReply({
    embeds: [
      buildWelcomeEmbed(
        getWelcomeSettings(guild.id),
        config.GUILD_MEMBERS_INTENT,
      ),
    ],
  });
}
