import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it } from 'vitest';
import {
  botPositionIn,
  canManageGuild,
  requireGuild,
  requirePermission,
  toRoleInfo,
} from '../../../../service/commands/shared/guild';
import { UserError } from '../../../../service/helper/errors';

type Guild = Parameters<typeof botPositionIn>[0];
type Role = Parameters<typeof toRoleInfo>[0];
type Perms = Parameters<typeof canManageGuild>[0];

const permissions = (...allowed: bigint[]) =>
  ({
    memberPermissions: { has: (flag: bigint) => allowed.includes(flag) },
  }) as unknown as Perms;

describe('requireGuild', () => {
  it.each([
    ['server', { guildId: null, guild: {} }],
    ['guild', { guildId: 'g', guild: null }],
  ])('[ERROR] refuses what is used outside a %s', (_, interaction) => {
    expect(() => requireGuild(interaction as never)).toThrow(UserError);
  });

  it('[SUCCESS] gives back the server', () => {
    const guild = { id: 'g' };

    expect(requireGuild({ guildId: 'g', guild } as never)).toBe(guild);
  });
});

describe('requirePermission', () => {
  it('[ERROR] names the permission that is missing', () => {
    expect(() =>
      requirePermission(permissions(), PermissionFlagsBits.BanMembers),
    ).toThrow(/Banear miembros/);
  });

  it('[ERROR] refuses an interaction that has no permissions to look at', () => {
    expect(() =>
      requirePermission(
        { memberPermissions: null },
        PermissionFlagsBits.ManageGuild,
      ),
    ).toThrow(UserError);
  });

  it('[ERROR] falls back to a generic name for a permission it does not know', () => {
    expect(() =>
      requirePermission(permissions(), PermissionFlagsBits.ViewChannel),
    ).toThrow(/necesario/);
  });

  it('[SUCCESS] lets in who has it', () => {
    expect(() =>
      requirePermission(
        permissions(PermissionFlagsBits.ManageGuild),
        PermissionFlagsBits.ManageGuild,
      ),
    ).not.toThrow();
  });
});

describe('canManageGuild', () => {
  it('[SUCCESS] tells who manages the server', () => {
    expect(canManageGuild(permissions(PermissionFlagsBits.ManageGuild))).toBe(
      true,
    );
    expect(canManageGuild(permissions())).toBe(false);
    expect(canManageGuild({ memberPermissions: null })).toBe(false);
  });
});

describe('toRoleInfo and botPositionIn', () => {
  it('[SUCCESS] copy what the checks of roles need', () => {
    const role = {
      id: 'r',
      guild: { id: 'g' },
      managed: true,
      position: 3,
      permissions: { has: () => true },
    } as unknown as Role;

    expect(toRoleInfo(role)).toMatchObject({
      id: 'r',
      guildId: 'g',
      managed: true,
      position: 3,
    });
  });

  it('[SUCCESS] find the highest role of the bot, or zero when it is not in the server', () => {
    const withBot = {
      members: { me: { roles: { highest: { position: 7 } } } },
    } as unknown as Guild;
    const withoutBot = { members: { me: null } } as unknown as Guild;

    expect(botPositionIn(withBot)).toBe(7);
    expect(botPositionIn(withoutBot)).toBe(0);
  });
});
