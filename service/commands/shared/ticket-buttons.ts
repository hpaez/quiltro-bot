import type { ButtonInteraction, Guild, GuildMember } from 'discord.js';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import {
  closeTicketOf,
  dropMissingTicket,
  findOpenTicket,
  getTicketSettings,
  recordTicket,
  ticketChannelName,
} from '../../business-logic/tickets';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';
import {
  TICKET_BUTTON_PREFIX,
  TICKET_CLOSE_ID,
  TICKET_OPEN_ID,
} from '../types/moderation.types';
import { replyToButtonError } from './button-error';
import { requireGuild } from './guild';

/** What the person who opens a ticket and the staff can do in its channel. */
const MEMBER_ALLOW = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.AttachFiles,
];
const CLOSE_DELAY_MS = 5000;

/** @returns The row with the button that closes a ticket. */
export const buildCloseRow = (): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(TICKET_CLOSE_ID)
      .setLabel('Cerrar ticket')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
  );

/**
 * Opens a private channel for who pressed the button of the panel.
 *
 * @param interaction - The press.
 * @param guild - The server.
 */
async function openTicket(
  interaction: ButtonInteraction,
  guild: Guild,
): Promise<void> {
  const { staffRoleId, categoryId } = getTicketSettings(guild.id);
  if (!staffRoleId) {
    throw new UserError(
      '🎫 Los tickets no están configurados en este servidor.',
    );
  }

  const existing = findOpenTicket(guild.id, interaction.user.id);
  if (existing) {
    if (guild.channels.cache.has(existing.channelId)) {
      throw new UserError(
        `🎫 Ya tienes un ticket abierto: <#${existing.channelId}>.`,
      );
    }
    // Somebody deleted the channel by hand: the ticket cannot stay open.
    dropMissingTicket(existing.channelId);
  }

  const botId = interaction.client.user.id;
  let channel;
  try {
    channel = await guild.channels.create({
      name: ticketChannelName(interaction.user.username),
      type: ChannelType.GuildText,
      parent: categoryId,
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: MEMBER_ALLOW },
        { id: staffRoleId, allow: MEMBER_ALLOW },
        {
          id: botId,
          allow: [...MEMBER_ALLOW, PermissionFlagsBits.ManageChannels],
        },
      ],
      reason: `Ticket de ${interaction.user.username}`,
    });
  } catch (error) {
    logger.warn('Could not create the channel of a ticket', error);
    throw new UserError(
      '🔒 No pude crear el canal. Revisa que tenga el permiso «Administrar canales».',
    );
  }

  recordTicket(guild.id, channel.id, interaction.user.id);
  await channel.send({
    content: `🎫 ¡Hola <@${interaction.user.id}>! Cuéntanos qué necesitas; <@&${staffRoleId}> te ayudará.`,
    components: [buildCloseRow()],
    allowedMentions: { users: [interaction.user.id], roles: [staffRoleId] },
  });
  await interaction.reply({
    content: `🎫 Abrí tu ticket: <#${channel.id}>`,
    flags: MessageFlags.Ephemeral,
  });
}

/**
 * Closes the ticket of the channel where the button was pressed, and deletes the channel.
 *
 * @param interaction - The press.
 * @param guild - The server.
 */
async function closeTicket(
  interaction: ButtonInteraction,
  guild: Guild,
): Promise<void> {
  const { staffRoleId } = getTicketSettings(guild.id);
  const member = interaction.member as GuildMember | null;
  const isStaff =
    Boolean(staffRoleId && member?.roles.cache.has(staffRoleId)) ||
    Boolean(
      interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels),
    );

  closeTicketOf(interaction.channelId, {
    userId: interaction.user.id,
    isStaff,
  });
  await interaction.reply(
    `🔒 Ticket cerrado por <@${interaction.user.id}>. Borro este canal en ${CLOSE_DELAY_MS / 1000} segundos.`,
  );

  await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY_MS));
  try {
    await interaction.channel?.delete('Ticket cerrado');
  } catch (error) {
    logger.warn('Could not delete the channel of a closed ticket', error);
  }
}

/**
 * Answers the buttons of the tickets: the panel opens one, and inside it a button closes it.
 * A button that is not one of these is ignored.
 *
 * @param interaction - The press.
 */
export async function handleTicketButton(
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(TICKET_BUTTON_PREFIX)) return;

  try {
    const guild = requireGuild(interaction);
    if (interaction.customId === TICKET_OPEN_ID) {
      await openTicket(interaction, guild);
    } else if (interaction.customId === TICKET_CLOSE_ID) {
      await closeTicket(interaction, guild);
    }
  } catch (error) {
    await replyToButtonError(interaction, error, 'the tickets');
  }
}
