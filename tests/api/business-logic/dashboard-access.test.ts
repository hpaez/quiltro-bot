import { PermissionFlagsBits } from 'discord.js';
import type { Guild } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  accessOf,
  findMember,
  manageableGuilds,
  memberManagesGuild,
} from '../../../api/business-logic/dashboard-access';
import {
  GUILD_ID,
  MANAGER_ID,
  MEMBER_ID,
  OTHER_GUILD_ID,
  STRANGER_ID,
  fakeClient,
  usualGuilds,
} from '../../support/api';

/** @returns The fake server of the client. */
const guildOf = (client: ReturnType<typeof fakeClient>, id: string): Guild => {
  const guild = client.guilds.cache.get(id);
  if (!guild) throw new Error('no such guild');
  return guild;
};

describe('findMember', () => {
  it('[ERROR] gives nothing when the person is not in the server', async () => {
    const client = fakeClient(usualGuilds());

    expect(
      await findMember(guildOf(client, GUILD_ID), STRANGER_ID),
    ).toBeUndefined();
  });

  it('[ERROR] lets the other failures of Discord through', async () => {
    const client = fakeClient([
      { id: GUILD_ID, fetchError: new Error('boom') },
    ]);

    await expect(
      findMember(guildOf(client, GUILD_ID), MANAGER_ID),
    ).rejects.toThrow('boom');
  });

  it('[SUCCESS] asks Discord instead of trusting what the bot remembers', async () => {
    const client = fakeClient(usualGuilds());
    const guild = guildOf(client, GUILD_ID);
    const fetch = vi.spyOn(guild.members, 'fetch');

    const member = await findMember(guild, MANAGER_ID);

    expect(member?.id).toBe(MANAGER_ID);
    expect(fetch).toHaveBeenCalledWith({
      user: MANAGER_ID,
      force: true,
    });
  });
});

describe('memberManagesGuild', () => {
  it.each([
    ['Manage Server', [PermissionFlagsBits.ManageGuild], true],
    ['Administrator', [PermissionFlagsBits.Administrator], true],
    ['only chatting', [PermissionFlagsBits.SendMessages], false],
    ['nothing', [], false],
  ])('[SUCCESS] with %s the answer is %s', async (_, permissions, expected) => {
    const client = fakeClient([
      { id: GUILD_ID, members: { [MANAGER_ID]: { permissions } } },
    ]);
    const member = await findMember(guildOf(client, GUILD_ID), MANAGER_ID);

    expect(member && memberManagesGuild(member)).toBe(expected);
  });

  it('[SUCCESS] the owner always manages the server', async () => {
    const client = fakeClient([
      { id: GUILD_ID, members: { [MANAGER_ID]: { permissions: 'owner' } } },
    ]);
    const member = await findMember(guildOf(client, GUILD_ID), MANAGER_ID);

    expect(member && memberManagesGuild(member)).toBe(true);
  });
});

describe('accessOf', () => {
  it('[ERROR] gives nothing for a server the bot is not in', async () => {
    const client = fakeClient(usualGuilds());

    expect(
      await accessOf(client, '999999999999999999', MANAGER_ID),
    ).toBeUndefined();
  });

  it('[ERROR] gives nothing when the person is not a member', async () => {
    const client = fakeClient(usualGuilds());

    expect(await accessOf(client, GUILD_ID, STRANGER_ID)).toBeUndefined();
  });

  it('[SUCCESS] says whether the person can manage the server', async () => {
    const client = fakeClient(usualGuilds());

    expect((await accessOf(client, GUILD_ID, MANAGER_ID))?.canManage).toBe(
      true,
    );
    expect((await accessOf(client, GUILD_ID, MEMBER_ID))?.canManage).toBe(
      false,
    );
  });
});

describe('manageableGuilds', () => {
  it('[ERROR] gives nothing to someone who manages no server', async () => {
    const client = fakeClient(usualGuilds());

    expect(await manageableGuilds(client, MEMBER_ID)).toEqual([]);
    expect(await manageableGuilds(client, STRANGER_ID)).toEqual([]);
  });

  it('[SUCCESS] lists only the servers the person manages', async () => {
    const client = fakeClient([
      ...usualGuilds(),
      {
        id: '666666666666666666',
        members: {
          [MANAGER_ID]: { permissions: [PermissionFlagsBits.Administrator] },
        },
      },
    ]);

    const access = await manageableGuilds(client, MANAGER_ID);

    expect(access.map(entry => entry.guild.id)).toEqual([
      GUILD_ID,
      '666666666666666666',
    ]);
    expect(access.map(entry => entry.guild.id)).not.toContain(OTHER_GUILD_ID);
  });
});
