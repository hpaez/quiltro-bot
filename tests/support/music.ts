import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
} from 'discord.js';
import type {
  LavalinkManager,
  Player,
  Track,
  UnresolvedQuery,
} from 'lavalink-client';
import { vi } from 'vitest';
import type { MusicTrack } from '../../service/business-logic/types/music.types';

type TrackInfo = Track['info'];

/**
 * Builds a song of Lavalink with sensible values; each test only says what matters to it.
 *
 * @param overrides - Fields of `info`, and the `requester`.
 * @returns The song.
 */
export function makeTrack(
  overrides: Partial<TrackInfo> & { requester?: unknown } = {},
): Track {
  const { requester = 'user-1', ...info } = overrides;

  return {
    info: {
      identifier: 'id',
      title: 'Song',
      author: 'Artist',
      duration: 180_000,
      artworkUrl: 'https://img.test/a.jpg',
      uri: 'https://youtu.be/id',
      sourceName: 'youtube',
      isSeekable: true,
      isStream: false,
      isrc: null,
      ...info,
    },
    pluginInfo: {},
    requester,
  } as unknown as Track;
}

/** The parts of a player that the tests change or check. */
export interface FakePlayer {
  guildId: string;
  voiceChannelId: string;
  textChannelId: string | null;
  playing: boolean;
  paused: boolean;
  connected: boolean;
  repeatMode: 'off' | 'track' | 'queue';
  volume: number;
  position: number;
  queue: {
    tracks: Track[];
    current: Track | null;
    add: ReturnType<typeof vi.fn>;
    splice: ReturnType<typeof vi.fn>;
    shuffle: ReturnType<typeof vi.fn>;
    shiftPrevious: ReturnType<typeof vi.fn>;
    utils: { totalDuration: ReturnType<typeof vi.fn> };
  };
  connect: ReturnType<typeof vi.fn>;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  resume: ReturnType<typeof vi.fn>;
  skip: ReturnType<typeof vi.fn>;
  stopPlaying: ReturnType<typeof vi.fn>;
  setVolume: ReturnType<typeof vi.fn>;
  setRepeatMode: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
  seek: ReturnType<typeof vi.fn>;
  setSponsorBlock: ReturnType<typeof vi.fn>;
  filterManager: {
    resetFilters: ReturnType<typeof vi.fn>;
    setEQPreset: ReturnType<typeof vi.fn>;
    toggleNightcore: ReturnType<typeof vi.fn>;
    toggleVaporwave: ReturnType<typeof vi.fn>;
    toggleRotation: ReturnType<typeof vi.fn>;
    toggleKaraoke: ReturnType<typeof vi.fn>;
  };
}

/**
 * Builds a player that only remembers how it was used.
 *
 * @param overrides - Anything to start with something else than the defaults.
 * @returns The player, as the tests see it.
 */
export function makePlayer(overrides: Partial<FakePlayer> = {}): FakePlayer {
  const queue: FakePlayer['queue'] = {
    tracks: [],
    current: null,
    add: vi.fn((tracks: Track | Track[]) => {
      queue.tracks.push(...(Array.isArray(tracks) ? tracks : [tracks]));
      return Promise.resolve(queue.tracks.length);
    }),
    splice: vi.fn((index: number, amount: number) =>
      Promise.resolve(queue.tracks.splice(index, amount)),
    ),
    shuffle: vi.fn(() => Promise.resolve(queue.tracks.length)),
    shiftPrevious: vi.fn(() => Promise.resolve(null)),
    utils: { totalDuration: vi.fn(() => 0) },
  };
  const player: FakePlayer = {
    guildId: 'guild-1',
    voiceChannelId: 'voice-1',
    textChannelId: 'text-1',
    playing: false,
    paused: false,
    connected: true,
    repeatMode: 'off',
    volume: 50,
    position: 60_000,
    queue,
    connect: vi.fn(() => Promise.resolve(player)),
    play: vi.fn(() => Promise.resolve(player)),
    pause: vi.fn(() => Promise.resolve(player)),
    resume: vi.fn(() => Promise.resolve(player)),
    skip: vi.fn(() => Promise.resolve(player)),
    stopPlaying: vi.fn(() => Promise.resolve(player)),
    setVolume: vi.fn(() => Promise.resolve(player)),
    setRepeatMode: vi.fn(() => Promise.resolve(player)),
    destroy: vi.fn(() => Promise.resolve(player)),
    seek: vi.fn(() => Promise.resolve(player)),
    setSponsorBlock: vi.fn(() => Promise.resolve()),
    filterManager: {
      resetFilters: vi.fn(() => Promise.resolve()),
      setEQPreset: vi.fn(() => Promise.resolve()),
      toggleNightcore: vi.fn(() => Promise.resolve()),
      toggleVaporwave: vi.fn(() => Promise.resolve()),
      toggleRotation: vi.fn(() => Promise.resolve()),
      toggleKaraoke: vi.fn(() => Promise.resolve()),
    },
    ...overrides,
  };

  return player;
}

/**
 * Builds a Lavalink client with one server and the given players.
 *
 * @param players - The players that exist, by server.
 * @returns The client and the pieces the tests set up or check.
 */
export function makeManager(players: Record<string, FakePlayer> = {}) {
  const node = { search: vi.fn() };
  const manager = {
    useable: true,
    getPlayer: vi.fn((guildId: string) => players[guildId]),
    createPlayer: vi.fn(),
    nodeManager: { leastUsedNodes: vi.fn(() => [node]) },
    utils: {
      // Like the real one: an unresolved song keeps what it was built with.
      buildUnresolvedTrack: vi.fn(
        (query: UnresolvedQuery, requester: unknown) => ({
          info: query,
          pluginInfo: {},
          requester,
          resolve: vi.fn(),
        }),
      ),
    },
  };

  return {
    manager: manager as unknown as LavalinkManager,
    mocks: manager,
    node,
  };
}

/**
 * @param player - A fake player.
 * @returns The same player, typed as the real one.
 */
export const asPlayer = (player: FakePlayer): Player =>
  player as unknown as Player;

/**
 * Builds a song as the embeds show it; each test only says what matters to it.
 *
 * @param overrides - Fields to change.
 * @returns The song.
 */
export const makeMusicTrack = (
  overrides: Partial<MusicTrack> = {},
): MusicTrack => ({
  title: 'Song',
  author: 'Artist',
  url: 'https://youtu.be/id',
  durationMs: 180_000,
  artworkUrl: undefined,
  isStream: false,
  requesterId: undefined,
  ...overrides,
});

/** What a test says about who uses a music command and from where. */
interface FakeMusicInteractionOptions {
  /** `null` means the command was used outside a server. */
  guildId?: string | null;
  channelId?: string | null;
  userId?: string;
  /** Voice channel the user is in; `null` for none. */
  voiceChannelId?: string | null;
  /** What the server knows about that voice channel (its type and permissions). */
  voiceChannel?: unknown;
  strings?: Record<string, string | null>;
  integers?: Record<string, number | null>;
  booleans?: Record<string, boolean | null>;
  roles?: Record<string, { id: string } | null>;
  /** Roles of the member, as the API gives them (a list) or as the cache does (a map). */
  memberRoles?: string[] | { cache: Map<string, unknown> };
  /** Whether the member can manage the server; leave it out for an interaction without permissions. */
  canManage?: boolean;
  /** What the user has typed in the option being completed. */
  focused?: string;
}

/**
 * Builds the interaction of a music command (or of its autocomplete) that only remembers how it
 * was answered. By default the user `user-1` is in the voice channel `voice-1` of `guild-1`.
 *
 * @param options - Who asks, from where, and the values of the options.
 * @returns The interaction (as a command and as an autocomplete) and its answers.
 */
export function fakeMusicInteraction({
  guildId = 'guild-1',
  channelId = 'text-1',
  userId = 'user-1',
  voiceChannelId = 'voice-1',
  voiceChannel,
  strings = {},
  integers = {},
  booleans = {},
  roles = {},
  memberRoles,
  canManage,
  focused = '',
}: FakeMusicInteractionOptions = {}) {
  const editReply = vi.fn(() => Promise.resolve());
  const respond = vi.fn(() => Promise.resolve());

  const states = new Map<string, unknown>(
    voiceChannelId ? [[userId, { channelId: voiceChannelId }]] : [],
  );
  const channels = new Map<string, unknown>(
    voiceChannel && voiceChannelId ? [[voiceChannelId, voiceChannel]] : [],
  );
  const interaction = {
    guildId,
    channelId,
    guild:
      guildId === null
        ? null
        : { voiceStates: { cache: states }, channels: { cache: channels } },
    user: { id: userId },
    member: memberRoles ? { roles: memberRoles } : null,
    memberPermissions:
      canManage === undefined ? null : { has: vi.fn(() => canManage) },
    options: {
      getBoolean: vi.fn((name: string) => booleans[name] ?? null),
      getRole: vi.fn((name: string) => roles[name] ?? null),
      getString: vi.fn((name: string) => strings[name] ?? null),
      getInteger: vi.fn((name: string) => integers[name] ?? null),
      getFocused: vi.fn(() => focused),
      getSubcommand: vi.fn(() => ''),
    },
    editReply,
    respond,
  };

  return {
    interaction: interaction as unknown as ChatInputCommandInteraction,
    autocomplete: interaction as unknown as AutocompleteInteraction,
    editReply,
    respond,
  };
}

/**
 * @param editReply - The `editReply` of a fake interaction.
 * @returns What the command answered the first time.
 */
export const repliedWith = (editReply: ReturnType<typeof vi.fn>): unknown =>
  (editReply.mock.calls as unknown as [unknown][])[0]?.[0];
