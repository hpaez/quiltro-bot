import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { saveTicketSettings } from '../business-logic/tickets';
import { UserError } from '../helper/errors';
import { requireGuild, requirePermission } from './shared/guild';
import { TICKET_OPEN_ID } from './types/moderation.types';

const CHANNEL_OPTION = 'channel';
const STAFF_OPTION = 'staff-role';
const CATEGORY_OPTION = 'category';

/** Definition of the `/ticket` slash command. */
export const data = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('Private channels to talk with the staff')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(subcommand =>
    subcommand
      .setName('panel')
      .setDescription('Post the message with the button that opens tickets')
      .addRoleOption(option =>
        option
          .setName(STAFF_OPTION)
          .setDescription('Role that sees and closes every ticket')
          .setRequired(true),
      )
      .addChannelOption(option =>
        option
          .setName(CHANNEL_OPTION)
          .setDescription('Where to post the panel (this channel by default)')
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement,
          ),
      )
      .addChannelOption(option =>
        option
          .setName(CATEGORY_OPTION)
          .setDescription('Category for the ticket channels')
          .addChannelTypes(ChannelType.GuildCategory),
      ),
  );

/**
 * Saves how tickets work in the server and posts the panel that opens them.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageGuild);

  const staff = interaction.options.getRole(STAFF_OPTION, true);
  const category = interaction.options.getChannel(CATEGORY_OPTION);
  const chosen = interaction.options.getChannel(CHANNEL_OPTION);

  const channel = chosen
    ? await guild.channels.fetch(chosen.id)
    : interaction.channel;
  if (!channel?.isSendable()) {
    throw new UserError('🎫 No puedo escribir en ese canal.');
  }

  saveTicketSettings(guild.id, {
    staffRoleId: staff.id,
    categoryId: category?.id ?? null,
  });
  await channel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('🎫 Soporte')
        .setDescription(
          'Pulsa el botón para abrir un ticket: se crea un canal privado donde solo tú y el staff pueden escribir.',
        ),
    ],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(TICKET_OPEN_ID)
          .setLabel('Abrir ticket')
          .setEmoji('🎫')
          .setStyle(ButtonStyle.Primary),
      ),
    ],
  });

  return interaction.editReply(
    `🎫 Listo: puse el panel en <#${channel.id}>. El staff es <@&${staff.id}>.`,
  );
}
