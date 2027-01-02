import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { buildMusicContext } from '../../../../service/commands/shared/music-context';
import { UserError } from '../../../../service/helper/errors';

type Input = Parameters<typeof buildMusicContext>[0];

/** An interaction inside a server where the user is in the voice channel `voice-1`. */
function interaction(overrides: Record<string, unknown> = {}): Input {
  const states = [
    { id: 'user-1', channelId: 'voice-1', member: { user: { bot: false } } },
    { id: 'friend', channelId: 'voice-1', member: { user: { bot: false } } },
    { id: 'bot', channelId: 'voice-1', member: { user: { bot: true } } },
    { id: 'other', channelId: 'voice-2', member: { user: { bot: false } } },
  ];

  return {
    guildId: 'guild-1',
    channelId: 'text-1',
    user: { id: 'user-1' },
    member: { roles: ['role-1'] },
    memberPermissions: { has: () => false },
    guild: {
      voiceStates: {
        cache: {
          get: (id: string) => states.find(state => state.id === id),
          values: () => states.values(),
        },
      },
    },
    ...overrides,
  } as unknown as Input;
}

describe('buildMusicContext', () => {
  it.each([
    ['server', { guildId: null }],
    ['guild', { guild: null }],
    ['channel', { channelId: null }],
  ])('[ERROR] refuses what is not used inside a %s', (_, overrides) => {
    expect(() => buildMusicContext(interaction(overrides))).toThrow(UserError);
  });

  it.each([
    ['the channel does not exist', undefined],
    ['the channel has no permissions to read', { permissionsFor: () => null }],
    ['the user lacks them', { permissionsFor: () => ({ has: () => false }) }],
  ])('[ERROR] denies listening when %s', (_, channel) => {
    const context = buildMusicContext(
      interaction({
        guild: {
          voiceStates: { cache: new Map() },
          channels: { cache: { get: () => channel } },
        },
      }),
    );

    expect(context.canListenIn?.('voice-2')).toBe(false);
  });

  it('[SUCCESS] allows listening to a channel the user can see and join', () => {
    const has = vi.fn(() => true);
    const context = buildMusicContext(
      interaction({
        guild: {
          voiceStates: { cache: new Map() },
          channels: {
            cache: { get: () => ({ permissionsFor: () => ({ has }) }) },
          },
        },
      }),
    );

    expect(context.canListenIn?.('voice-2')).toBe(true);
    expect(has).toHaveBeenCalledWith([
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.Connect,
    ]);
  });

  it('[SUCCESS] says where the user is and how many people listen with them', () => {
    expect(buildMusicContext(interaction())).toMatchObject({
      guildId: 'guild-1',
      textChannelId: 'text-1',
      userId: 'user-1',
      voiceChannelId: 'voice-1',
      listeners: 2,
    });
  });

  it('[SUCCESS] says nobody listens when the user is not in a voice channel', () => {
    const context = buildMusicContext(
      interaction({ user: { id: 'stranger' } }),
    );

    expect(context.voiceChannelId).toBeUndefined();
    expect(context.listeners).toBe(0);
  });

  it.each([
    ['a list of ids', { roles: ['role-1'] }],
    [
      'the roles of the member in cache',
      { roles: { cache: new Map([['role-1', {}]]) } },
    ],
  ])('[SUCCESS] reads the roles from %s', (_, member) => {
    expect(buildMusicContext(interaction({ member })).roleIds).toEqual([
      'role-1',
    ]);
  });

  it('[SUCCESS] has no roles without a member', () => {
    expect(buildMusicContext(interaction({ member: null })).roleIds).toEqual(
      [],
    );
  });

  it('[SUCCESS] knows who may manage the server', () => {
    const manager = interaction({
      memberPermissions: {
        has: (flag: bigint) => flag === PermissionFlagsBits.ManageGuild,
      },
    });

    expect(buildMusicContext(manager).canManage).toBe(true);
    expect(
      buildMusicContext(interaction({ memberPermissions: null })).canManage,
    ).toBe(false);
  });
});
