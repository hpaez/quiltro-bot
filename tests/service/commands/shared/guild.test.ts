import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it } from 'vitest';
import {
  requireGuild,
  requirePermission,
} from '../../../../service/commands/shared/guild';
import { UserError } from '../../../../service/helper/errors';
import { Language, useLanguage } from '../../../support/i18n';

type Perms = Parameters<typeof requirePermission>[0];

const permissions = (...allowed: bigint[]) =>
  ({
    memberPermissions: { has: (flag: bigint) => allowed.includes(flag) },
  }) as unknown as Perms;

useLanguage(Language.SpanishLatam);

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
