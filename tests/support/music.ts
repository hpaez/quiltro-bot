import type { LavalinkManager, Player, Track } from 'lavalink-client';
import { vi } from 'vitest';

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
