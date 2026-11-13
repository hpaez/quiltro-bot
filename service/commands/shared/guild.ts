import type { BaseInteraction, Guild } from 'discord.js';
import { PermissionFlagsBits } from 'discord.js';
import { UserError } from '../../helper/errors';

const PERMISSION_NAMES = new Map<bigint, string>([
  [PermissionFlagsBits.ManageGuild, 'Administrar servidor'],
  [PermissionFlagsBits.ManageRoles, 'Administrar roles'],
  [PermissionFlagsBits.ManageMessages, 'Administrar mensajes'],
  [PermissionFlagsBits.KickMembers, 'Expulsar miembros'],
  [PermissionFlagsBits.BanMembers, 'Banear miembros'],
  [PermissionFlagsBits.ModerateMembers, 'Aislar temporalmente a miembros'],
  [PermissionFlagsBits.ManageChannels, 'Administrar canales'],
]);

/**
 * @param interaction - A command or a button.
 * @returns The server where it was used.
 * @throws {UserError} When it was used in a private chat.
 */
export function requireGuild(
  interaction: Pick<BaseInteraction, 'guildId' | 'guild'>,
): Guild {
  if (!interaction.guildId || !interaction.guild) {
    throw new UserError('🏠 Este comando solo funciona dentro de un servidor.');
  }

  return interaction.guild;
}

/**
 * Checks that who uses a command has a permission, even when Discord let them in.
 *
 * @param interaction - The command.
 * @param permission - What it takes.
 * @throws {UserError} When they do not have it.
 */
export function requirePermission(
  interaction: Pick<BaseInteraction, 'memberPermissions'>,
  permission: bigint,
): void {
  if (interaction.memberPermissions?.has(permission)) {
    return;
  }

  const name = PERMISSION_NAMES.get(permission) ?? 'necesario';
  throw new UserError(`🔒 Necesitas el permiso «${name}» para hacer esto.`);
}
