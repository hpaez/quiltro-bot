import { PermissionFlagsBits } from 'discord.js';
import type { RoleInfo } from './types/community.types';

/** Permissions that make a role too powerful to give out with a button or by itself. */
const RISKY_PERMISSIONS = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.ManageNicknames,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.MentionEveryone,
] as const;

/**
 * Checks that the bot may hand out a role on its own (menus of roles, roles for new members).
 *
 * @param role - The role.
 * @param botPosition - Position of the highest role of the bot: it cannot give roles above it.
 * @returns Why the role cannot be given, or `undefined` when it can.
 */
export function roleProblem(
  role: RoleInfo,
  botPosition: number,
): string | undefined {
  if (role.id === role.guildId) return '🚫 No puedo repartir el rol @everyone.';
  if (role.managed) {
    return '🤖 Ese rol lo administra una integración o un bot: no se puede dar a mano.';
  }
  if (role.position >= botPosition) {
    return '⚠️ Ese rol está por encima de mi rol más alto. Sube mi rol en los ajustes del servidor para poder darlo.';
  }
  if (RISKY_PERMISSIONS.some(permission => role.permissions.has(permission))) {
    return '🔒 Ese rol tiene permisos de moderación o administración: por seguridad no lo reparto yo.';
  }

  return undefined;
}
