import { describe, expect, it } from 'vitest';
import type { EventSummary } from '../../../../service/business-logic/types/community.types';
import {
  buildEventButtons,
  buildEventEmbed,
  buildEventListEmbed,
  buildEventMessage,
  buildLeaderboardEmbed,
  buildRankEmbed,
  buildReminderListEmbed,
  buildRoleMenuMessage,
  buildServerInfoEmbed,
  buildUserInfoEmbed,
  buildWelcomeEmbed,
} from '../../../../service/commands/embeds/community';

const event = {
  id: 7,
  guildId: 'guild-1',
  channelId: 'chan-1',
  messageId: null,
  title: 'Noche de juegos',
  description: null,
  startsAt: Date.UTC(2026, 11, 25, 12),
  capacity: null,
  creatorId: 'user-1',
  reminded: false,
  cancelled: false,
};
const summary = (overrides: Partial<EventSummary> = {}): EventSummary => ({
  event,
  yes: [],
  maybe: [],
  no: [],
  ...overrides,
});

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

describe('buildReminderListEmbed', () => {
  it('[SUCCESS] lists the reminders with their number', () => {
    const embed = buildReminderListEmbed([
      {
        id: 3,
        userId: 'u',
        channelId: null,
        text: 'llamar a mamá',
        dueAt: 2_000_000,
      },
    ]).toJSON();

    expect(embed.description).toContain('`#3`');
    expect(embed.description).toContain('llamar a mamá');
  });
});

describe('buildEventEmbed', () => {
  it('[SUCCESS] shows the answers, the capacity and the description', () => {
    const embed = buildEventEmbed(
      summary({
        event: { ...event, capacity: 4, description: 'Trae snacks' },
        yes: ['u1', 'u2'],
        maybe: ['u3'],
        no: [],
      }),
    );

    expect(embed.toJSON()).toMatchObject({
      title: '📅 Noche de juegos',
      description: 'Trae snacks',
      footer: { text: 'Evento #7' },
    });
    expect(fields(embed)).toMatchObject({
      '✅ Van (2/4)': '<@u1> <@u2>',
      '❔ Tal vez (1)': '<@u3>',
      '❌ No van (0)': '—',
    });
  });

  it('[SUCCESS] says how many more people there are than the ones named', () => {
    const many = Array.from({ length: 30 }, (_, index) => `u${index}`);

    const value = fields(buildEventEmbed(summary({ yes: many })))[
      '✅ Van (30)'
    ];

    expect(value).toContain('y 5 más');
  });

  it('[SUCCESS] marks a cancelled event', () => {
    const embed = buildEventEmbed(
      summary({ event: { ...event, cancelled: true } }),
    ).toJSON();

    expect(embed.title).toBe('🚫 CANCELADO · Noche de juegos');
  });
});

describe('buildEventButtons and buildEventMessage', () => {
  it('[SUCCESS] has a button for each answer, with the event in its id', () => {
    const row = buildEventButtons(7).toJSON();

    expect(
      row.components.map(button => 'custom_id' in button && button.custom_id),
    ).toEqual(['rsvp:7:yes', 'rsvp:7:maybe', 'rsvp:7:no']);
  });

  it('[SUCCESS] disables the buttons of a cancelled event', () => {
    const { components } = buildEventMessage(
      summary({ event: { ...event, cancelled: true } }),
    );

    expect(
      components[0]?.toJSON().components.every(button => button.disabled),
    ).toBe(true);
  });
});

describe('buildEventListEmbed', () => {
  it('[SUCCESS] lists the events with their number', () => {
    const embed = buildEventListEmbed([summary({ yes: ['u1'] })]).toJSON();

    expect(embed.description).toContain('`#7` **Noche de juegos**');
    expect(embed.description).toContain('✅ 1');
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
