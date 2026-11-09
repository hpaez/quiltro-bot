import { PermissionFlagsBits } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearWelcome,
  getWelcomeSettings,
  updateWelcomeSettings,
} from '../../../service/business-logic/welcome';
import * as welcome from '../../../service/commands/welcome';
import { config } from '../../../service/helper/config';
import { UserError } from '../../../service/helper/errors';
import { fakeRole, fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/welcome');

const MANAGE = [PermissionFlagsBits.ManageGuild];
const settings = {
  channelId: 'chan-9',
  message: 'Hola {user}',
  roleId: 'role-1',
};

beforeEach(() => {
  vi.mocked(getWelcomeSettings).mockReturnValue(settings);
});

describe('/welcome', () => {
  it('[ERROR] is only for who manages the server', async () => {
    const { interaction } = fakeSlash({ subcommand: 'show' });

    await expect(welcome.execute(interaction)).rejects.toThrow(
      /Administrar servidor/,
    );
  });

  it('[ERROR] does not work in a private chat', async () => {
    const { interaction } = fakeSlash({ guildId: null, permissions: MANAGE });

    await expect(welcome.execute(interaction)).rejects.toThrow(UserError);
  });

  it('[ERROR] asks what to change when set gets nothing', async () => {
    const { interaction } = fakeSlash({
      subcommand: 'set',
      permissions: MANAGE,
    });

    await expect(welcome.execute(interaction)).rejects.toThrow(/qué cambiar/);
    expect(updateWelcomeSettings).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a role that is too powerful',
      fakeRole({ permissions: { has: () => true } }),
      /permisos/,
    ],
    ['a role above the bot', fakeRole({ position: 20 }), /por encima/],
    ['a role that is not in the server', undefined, /No encuentro/],
  ])('[ERROR] refuses %s', async (_, known, message) => {
    const roles = new Map(known ? [['role-1', known]] : []);
    const { interaction } = fakeSlash({
      subcommand: 'set',
      permissions: MANAGE,
      roles: { role: { id: 'role-1' } },
      guild: { roles: { cache: roles } },
    });

    await expect(welcome.execute(interaction)).rejects.toThrow(message);
    expect(updateWelcomeSettings).not.toHaveBeenCalled();
  });

  it('[SUCCESS] has a name and the permission of managers', () => {
    expect(welcome.data.name).toBe('welcome');
    expect(welcome.data.toJSON().default_member_permissions).toBe(
      String(PermissionFlagsBits.ManageGuild),
    );
  });

  it('[SUCCESS] saves what the user chose and shows the result', async () => {
    const { interaction, editReply } = fakeSlash({
      subcommand: 'set',
      permissions: MANAGE,
      strings: { message: 'Hola {user}' },
      channels: { channel: { id: 'chan-9' } },
      roles: { role: { id: 'role-1' } },
      guild: { roles: { cache: new Map([['role-1', fakeRole()]]) } },
    });

    await welcome.execute(interaction);

    expect(updateWelcomeSettings).toHaveBeenCalledWith('guild-1', {
      channelId: 'chan-9',
      message: 'Hola {user}',
      roleId: 'role-1',
    });
    expect(JSON.stringify(firstReply(editReply))).toContain('chan-9');
  });

  it('[SUCCESS] warns in the embed when the bot does not get the new members', async () => {
    const { interaction, editReply } = fakeSlash({
      subcommand: 'show',
      permissions: MANAGE,
    });

    await welcome.execute(interaction);

    expect(JSON.stringify(firstReply(editReply))).toContain(
      'GUILD_MEMBERS_INTENT',
    );
  });

  it('[SUCCESS] does not warn when the bot gets the new members', async () => {
    config.GUILD_MEMBERS_INTENT = true;
    const { interaction, editReply } = fakeSlash({
      subcommand: 'show',
      permissions: MANAGE,
    });

    try {
      await welcome.execute(interaction);
    } finally {
      config.GUILD_MEMBERS_INTENT = false;
    }

    expect(JSON.stringify(firstReply(editReply))).not.toContain(
      'GUILD_MEMBERS_INTENT',
    );
  });

  it('[SUCCESS] turns it off', async () => {
    const { interaction, editReply } = fakeSlash({
      subcommand: 'off',
      permissions: MANAGE,
    });

    await welcome.execute(interaction);

    expect(clearWelcome).toHaveBeenCalledWith('guild-1');
    expect(firstReply(editReply)).toContain('ya no doy la bienvenida');
  });
});
