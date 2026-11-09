import { ChannelType } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import * as avatar from '../../../service/commands/avatar';
import * as serverinfo from '../../../service/commands/serverinfo';
import * as userinfo from '../../../service/commands/userinfo';
import { fakeSlash, firstReply } from '../../support/discord';

/** A user as Discord gives it. */
const person = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-2',
  username: 'beto',
  displayName: 'Beto',
  bot: false,
  createdTimestamp: 2_000_000,
  displayAvatarURL: vi.fn(() => 'https://cdn.test/beto.png'),
  ...overrides,
});

const embedOf = (editReply: ReturnType<typeof vi.fn>) =>
  (
    JSON.parse(JSON.stringify(firstReply(editReply))) as {
      embeds: {
        title: string;
        description?: string;
        image?: { url: string };
        thumbnail?: { url: string };
        fields?: { name: string; value: string }[];
      }[];
    }
  ).embeds[0];

describe('/avatar', () => {
  it('[SUCCESS] shows the picture of the user in full size by default', async () => {
    const { interaction, editReply, displayAvatarURL } = fakeSlash();

    await avatar.execute(interaction);

    expect(displayAvatarURL).toHaveBeenCalledWith({
      size: 1024,
      extension: 'png',
    });
    expect(embedOf(editReply)).toMatchObject({
      title: '🖼️ Avatar de Ana',
      image: { url: 'https://cdn.test/ana.png' },
    });
  });

  it('[SUCCESS] shows the picture of another member', async () => {
    const { interaction, editReply } = fakeSlash({ users: { user: person() } });

    await avatar.execute(interaction);

    expect(embedOf(editReply)?.image?.url).toBe('https://cdn.test/beto.png');
  });
});

describe('/userinfo', () => {
  it('[SUCCESS] shows a user that is not in the server', async () => {
    const { interaction, editReply } = fakeSlash({
      users: { user: person({ bot: true }) },
    });

    await userinfo.execute(interaction);

    const embed = embedOf(editReply);
    expect(embed?.title).toBe('🤖 Beto');
    expect(embed?.fields?.map(field => field.name)).toEqual([
      'Usuario',
      'Cuenta creada',
    ]);
  });

  it('[SUCCESS] adds the nickname, the join date and the roles of a member', async () => {
    const roles = new Map([
      ['guild-1', { id: 'guild-1', position: 0 }],
      ['low', { id: 'low', position: 1 }],
      ['high', { id: 'high', position: 5 }],
    ]);
    const member = {
      joinedTimestamp: 3_000_000,
      nickname: 'Betito',
      roles: { cache: roles },
    };
    const { interaction, editReply } = fakeSlash({
      users: { user: person() },
      guild: { members: { cache: new Map([['user-2', member]]) } },
    });

    await userinfo.execute(interaction);

    const fields = embedOf(editReply)?.fields ?? [];
    expect(fields.map(field => field.name)).toEqual([
      'Usuario',
      'Cuenta creada',
      'Apodo',
      'Se unió al servidor',
      'Roles (2)',
    ]);
    expect(fields.at(-1)?.value).toBe('<@&high> <@&low>');
  });

  it('[SUCCESS] says how many roles are left out when there are many', async () => {
    const roles = new Map(
      Array.from({ length: 20 }, (_, index) => [
        `r${index}`,
        { id: `r${index}`, position: index + 1 },
      ]),
    );
    const member = {
      joinedTimestamp: null,
      nickname: null,
      roles: { cache: roles },
    };
    const { interaction, editReply } = fakeSlash({
      users: { user: person() },
      guild: { members: { cache: new Map([['user-2', member]]) } },
    });

    await userinfo.execute(interaction);

    const roleField = embedOf(editReply)?.fields?.at(-1);
    expect(roleField?.name).toBe('Roles (20)');
    expect(roleField?.value).toContain('y 5 más');
  });

  it('[SUCCESS] shows the user of the command when no one is chosen', async () => {
    const { interaction, editReply } = fakeSlash({ guildId: null });

    await userinfo.execute(interaction);

    expect(embedOf(editReply)?.title).toBe('👤 Ana');
  });
});

describe('/serverinfo', () => {
  it('[ERROR] does not work in a private chat', async () => {
    const { interaction } = fakeSlash({ guildId: null });

    await expect(serverinfo.execute(interaction)).rejects.toThrow(
      /dentro de un servidor/,
    );
  });

  it('[SUCCESS] counts the channels by kind', async () => {
    const channels = [
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement,
      ChannelType.GuildVoice,
      ChannelType.GuildStageVoice,
      ChannelType.GuildCategory,
    ].map(type => ({ type }));
    const { interaction, editReply } = fakeSlash({
      guild: {
        ownerId: 'owner-1',
        createdTimestamp: 1_000_000,
        memberCount: 42,
        premiumTier: 1,
        premiumSubscriptionCount: 3,
        description: 'Un servidor',
        iconURL: () => 'https://cdn.test/icon.png',
        channels: { cache: new Map(channels.map((c, i) => [String(i), c])) },
        roles: {
          cache: new Map([
            ['a', {}],
            ['b', {}],
          ]),
        },
      },
    });

    await serverinfo.execute(interaction);

    const embed = embedOf(editReply);
    const field = (name: string) =>
      embed?.fields?.find(f => f.name === name)?.value;
    expect(embed).toMatchObject({
      title: '🏠 Casa',
      description: 'Un servidor',
      thumbnail: { url: 'https://cdn.test/icon.png' },
    });
    expect(field('Miembros')).toBe('42');
    expect(field('Canales')).toBe('💬 2 · 🔊 2');
    expect(field('Roles')).toBe('2');
    expect(field('Mejoras')).toBe('Nivel 1 (3)');
  });

  it('[SUCCESS] works for a server without icon, description or boosts', async () => {
    const { interaction, editReply } = fakeSlash({
      guild: {
        ownerId: 'owner-1',
        createdTimestamp: 1_000_000,
        memberCount: 1,
        premiumTier: 0,
        premiumSubscriptionCount: null,
        description: null,
        iconURL: () => null,
        channels: { cache: new Map() },
        roles: { cache: new Map() },
      },
    });

    await serverinfo.execute(interaction);

    const embed = embedOf(editReply);
    expect(embed?.thumbnail).toBeUndefined();
    expect(embed?.description).toBeUndefined();
    expect(embed?.fields?.find(f => f.name === 'Mejoras')?.value).toBe(
      'Nivel 0 (0)',
    );
  });
});
