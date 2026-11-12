import { describe, expect, it } from 'vitest';
import {
  buildLeaderboardEmbed,
  buildRankEmbed,
  buildRoleMenuMessage,
  buildServerInfoEmbed,
  buildUserInfoEmbed,
  buildWelcomeEmbed,
} from '../../../../service/commands/embeds/community';

const fields = (embed: {
  toJSON: () => { fields?: { name: string; value: string }[] };
}) =>
  Object.fromEntries((embed.toJSON().fields ?? []).map(f => [f.name, f.value]));

describe('buildRankEmbed', () => {
  it('[SUCCESS] draws the progress of the level', () => {
    const embed = buildRankEmbed(
      {
        userId: 'u',
        level: 2,
        xp: 450,
        xpInLevel: 150,
        xpForLevel: 300,
        rank: 3,
        messages: 20,
      },
      'Ana',
      'https://cdn.test/a.png',
    ).toJSON();

    expect(embed.title).toBe('🏅 Nivel 2 · puesto #3');
    expect(embed.description).toBe('▰▰▰▰▰▰▱▱▱▱▱▱\n150 / 300 XP del nivel');
  });
});

describe('buildLeaderboardEmbed', () => {
  it('[SUCCESS] gives medals to the first three and numbers to the rest', () => {
    const entries = [1, 2, 3, 4].map(n => ({
      userId: `u${n}`,
      level: 5 - n,
      xp: 100 * n,
    }));

    const text = buildLeaderboardEmbed(entries, 'Casa').toJSON().description;

    expect(text).toContain('🥇 <@u1>');
    expect(text).toContain('🥉 <@u3>');
    expect(text).toContain('`4.` <@u4>');
  });
});

describe('buildRoleMenuMessage', () => {
  it('[SUCCESS] shortens very long names of roles', () => {
    const { components } = buildRoleMenuMessage('Roles', null, [
      { id: 'r1', name: 'x'.repeat(200) },
    ]);

    const [button] = components[0]?.toJSON().components ?? [];
    expect(
      button && 'label' in button ? button.label?.length : 0,
    ).toBeLessThanOrEqual(80);
  });
});

describe('buildWelcomeEmbed', () => {
  it('[SUCCESS] says what is not set', () => {
    const embed = buildWelcomeEmbed(
      { channelId: undefined, message: 'Hola', roleId: undefined },
      true,
    );

    expect(fields(embed)).toMatchObject({
      'Canal': '_sin canal_',
      'Rol automático': '_ninguno_',
      'Mensaje': 'Hola',
    });
    expect(embed.toJSON().footer).toBeUndefined();
  });
});

describe('buildUserInfoEmbed and buildServerInfoEmbed', () => {
  it('[SUCCESS] write the numbers of a user and of a server', () => {
    const user = buildUserInfoEmbed({
      id: '1',
      username: 'ana',
      displayName: 'Ana',
      avatarUrl: 'https://cdn.test/a.png',
      isBot: false,
      createdAt: 1_000_000,
      joinedAt: undefined,
      roles: [],
      nickname: undefined,
    });
    const server = buildServerInfoEmbed({
      id: '2',
      name: 'Casa',
      iconUrl: undefined,
      ownerId: 'o',
      createdAt: 1_000_000,
      members: 3,
      textChannels: 1,
      voiceChannels: 1,
      roles: 4,
      boostTier: 0,
      boosts: 0,
      description: undefined,
    });

    expect(Object.keys(fields(user))).toEqual(['Usuario', 'Cuenta creada']);
    expect(fields(server)).toMatchObject({ Miembros: '3', Roles: '4' });
  });
});
