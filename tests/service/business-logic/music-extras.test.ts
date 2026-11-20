import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as MusicModule from '../../../service/business-logic/music';
import { findLyrics } from '../../../service/business-logic/lyrics';
import {
  applySponsorBlock,
  controlledPlayer,
  playingPlayer,
  playSaved,
} from '../../../service/business-logic/music';
import { getMusicSettings } from '../../../service/business-logic/music-access';
import {
  getHistory,
  listPlaylists,
  loadPlaylist,
  MAX_PLAYLISTS,
  lyricsOf,
  playlistNames,
  previousMusic,
  recordHistory,
  removePlaylist,
  saveQueueAsPlaylist,
  seekMusic,
  setMusicFilter,
  setSponsorBlock,
  showPlaylist,
} from '../../../service/business-logic/music-extras';
import type { GuildConfigStore } from '../../../service/database/types/guild-config.types';
import type { MusicStore } from '../../../service/database/types/music-store.types';
import type { MusicContext } from '../../../service/business-logic/types/music.types';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import { createGuildConfigStore } from '../../../service/database/guild-config';
import { createMusicStore } from '../../../service/database/music-store';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import {
  asPlayer,
  makeManager,
  makePlayer,
  makeTrack,
} from '../../support/music';
import {
  MusicFilter,
  PlayKind,
} from '../../../service/business-logic/types/music.types';
import { Language, useLanguage } from '../../support/i18n';

const lavalink = vi.hoisted(() => ({ getLavalink: vi.fn() }));
vi.mock('../../../service/integrations/lavalink', () => ({
  DEFAULT_SEARCH_PLATFORM: 'ytsearch',
  getLavalink: lavalink.getLavalink,
  peekLavalink: vi.fn(),
}));
const database = vi.hoisted(
  (): {
    config: GuildConfigStore | undefined;
    music: MusicStore | undefined;
  } => ({ config: undefined, music: undefined }),
);
vi.mock('../../../service/database', () => ({
  getGuildConfig: () => database.config,
  getMusicStore: () => database.music,
}));
vi.mock('../../../service/helper/config', () => ({
  config: { MUSIC_IDLE_MINUTES: 5 },
}));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../../service/business-logic/lyrics');
vi.mock('../../../service/business-logic/music', async importOriginal => ({
  ...(await importOriginal<typeof MusicModule>()),
  controlledPlayer: vi.fn(),
  playingPlayer: vi.fn(),
  playSaved: vi.fn(),
  applySponsorBlock: vi.fn(() => Promise.resolve()),
}));

const GUILD = 'guild-1';
const context: MusicContext = {
  guildId: GUILD,
  voiceChannelId: 'voice-1',
  textChannelId: 'text-1',
  userId: 'user-1',
};

let db: DatabaseSync;

/** A player that plays a song and has the given songs waiting. */
function playing(waiting = 0) {
  const player = makePlayer({ playing: true });
  player.queue.current = makeTrack({ title: 'Now', uri: 'https://now' });
  for (let index = 0; index < waiting; index += 1) {
    player.queue.tracks.push(makeTrack({ title: `Next ${index}` }));
  }
  return player;
}

/** Makes the Lavalink client know only that player. */
function useManager(player?: ReturnType<typeof makePlayer>) {
  const setup = makeManager(player ? { [GUILD]: player } : {});
  lavalink.getLavalink.mockReturnValue(setup.manager);
  return setup;
}

beforeEach(() => {
  vi.clearAllMocks();
  db = openDatabase(IN_MEMORY);
  database.config = createGuildConfigStore(db);
  database.music = createMusicStore(db);
  useManager();
});

afterEach(() => {
  db.close();
});

useLanguage(Language.SpanishLatam);

describe('seekMusic', () => {
  it.each([
    ['a live stream', { isStream: true }],
    ['a song that cannot be moved', { isSeekable: false }],
  ])('[ERROR] refuses %s', async (_, info) => {
    const player = playing();
    player.queue.current = makeTrack(info);
    vi.mocked(playingPlayer).mockReturnValue(asPlayer(player));

    await expect(seekMusic(context, 1000)).rejects.toThrow(/posición/);
    expect(player.seek).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses a place past the end', async () => {
    const player = playing();
    vi.mocked(playingPlayer).mockReturnValue(asPlayer(player));

    await expect(seekMusic(context, 180_000)).rejects.toThrow(/3:00/);
  });

  it('[SUCCESS] moves the song', async () => {
    const player = playing();
    vi.mocked(playingPlayer).mockReturnValue(asPlayer(player));

    const result = await seekMusic(context, 90_000);

    expect(player.seek).toHaveBeenCalledWith(90_000);
    expect(result).toMatchObject({
      positionMs: 90_000,
      track: { title: 'Now' },
    });
  });
});

describe('previousMusic', () => {
  it('[ERROR] says there is no previous song', async () => {
    const player = playing();
    vi.mocked(controlledPlayer).mockReturnValue(asPlayer(player));

    await expect(previousMusic(context)).rejects.toThrow(/anterior/);
    expect(player.play).not.toHaveBeenCalled();
  });

  it('[SUCCESS] goes back and leaves the current song next in the queue', async () => {
    const player = playing(1);
    const before = makeTrack({ title: 'Before' });
    player.queue.shiftPrevious.mockResolvedValue(before);
    vi.mocked(controlledPlayer).mockReturnValue(asPlayer(player));

    const track = await previousMusic(context);

    expect(player.queue.splice).toHaveBeenCalledWith(
      0,
      0,
      player.queue.current,
    );
    expect(player.play).toHaveBeenCalledWith({ clientTrack: before });
    expect(track.title).toBe('Before');
  });

  it('[SUCCESS] goes back when nothing was playing', async () => {
    const player = makePlayer();
    player.queue.shiftPrevious.mockResolvedValue(
      makeTrack({ title: 'Before' }),
    );
    vi.mocked(controlledPlayer).mockReturnValue(asPlayer(player));

    await previousMusic(context);

    expect(player.queue.splice).not.toHaveBeenCalled();
  });
});

describe('setMusicFilter', () => {
  it.each([
    [MusicFilter.BassBoost, 'setEQPreset'],
    [MusicFilter.Nightcore, 'toggleNightcore'],
    [MusicFilter.Vaporwave, 'toggleVaporwave'],
    [MusicFilter.EightD, 'toggleRotation'],
    [MusicFilter.Karaoke, 'toggleKaraoke'],
  ] as const)(
    '[SUCCESS] %s resets the filters and applies its own',
    async (name, method) => {
      const player = playing();
      vi.mocked(controlledPlayer).mockReturnValue(asPlayer(player));

      await setMusicFilter(context, name);

      expect(player.filterManager.resetFilters).toHaveBeenCalled();
      expect(player.filterManager[method]).toHaveBeenCalled();
    },
  );

  it('[SUCCESS] off only removes the filters', async () => {
    const player = playing();
    vi.mocked(controlledPlayer).mockReturnValue(asPlayer(player));

    await setMusicFilter(context, MusicFilter.Off);

    expect(player.filterManager.resetFilters).toHaveBeenCalled();
    expect(player.filterManager.toggleNightcore).not.toHaveBeenCalled();
  });
});

describe('setSponsorBlock', () => {
  it('[SUCCESS] saves the choice and applies it to the player that exists', async () => {
    const player = playing();
    useManager(player);

    await setSponsorBlock(context, true);

    expect(getMusicSettings(GUILD).sponsorBlock).toBe(true);
    expect(applySponsorBlock).toHaveBeenCalledWith(player);
  });

  it('[SUCCESS] turning it off clears the segments, even if the plugin is missing', async () => {
    const player = playing();
    player.setSponsorBlock.mockRejectedValue(new Error('no plugin'));
    useManager(player);

    await expect(setSponsorBlock(context, false)).resolves.toBeUndefined();

    expect(player.setSponsorBlock).toHaveBeenCalledWith([]);
  });

  it('[SUCCESS] only saves the choice when nothing plays', async () => {
    await setSponsorBlock(context, true);

    expect(getMusicSettings(GUILD).sponsorBlock).toBe(true);
    expect(applySponsorBlock).not.toHaveBeenCalled();
  });
});

describe('lyricsOf', () => {
  it('[ERROR] needs a song to look for when nothing plays', () => {
    expect(() => lyricsOf(context, undefined)).toThrow(UserError);
  });

  it('[SUCCESS] looks for what the user wrote', async () => {
    vi.mocked(findLyrics).mockResolvedValue({
      title: 'T',
      artist: 'A',
      lyrics: 'la',
      instrumental: false,
    });

    await lyricsOf(context, 'my song');

    expect(findLyrics).toHaveBeenCalledWith({ text: 'my song' });
  });

  it('[SUCCESS] looks for the song that plays', async () => {
    useManager(playing());
    vi.mocked(findLyrics).mockResolvedValue({
      title: 'T',
      artist: 'A',
      lyrics: 'la',
      instrumental: false,
    });

    await lyricsOf(context, undefined);

    expect(findLyrics).toHaveBeenCalledWith({ title: 'Now', author: 'Artist' });
  });
});

describe('history', () => {
  it('[SUCCESS] remembers the songs that started and lists them newest first', () => {
    recordHistory(GUILD, makeTrack({ title: 'One', requester: 'u1' }));
    recordHistory(GUILD, makeTrack({ title: 'Two', requester: null }));

    const history = getHistory(GUILD);

    expect(history.map(entry => entry.track.title)).toEqual(['Two', 'One']);
    expect(history[1]).toMatchObject({ requesterId: 'u1' });
    expect(history[0]?.requesterId).toBeUndefined();
  });
});

describe('playlists', () => {
  it('[ERROR] cannot save when nothing plays', () => {
    expect(() => saveQueueAsPlaylist(context, 'Gym')).toThrow(/nada sonando/);

    useManager(makePlayer());
    expect(() => saveQueueAsPlaylist(context, 'Gym')).toThrow(/nada sonando/);
  });

  it.each(['', '   ', 'x'.repeat(41)])(
    '[ERROR] refuses the name "%s"',
    name => {
      useManager(playing());

      expect(() => saveQueueAsPlaylist(context, name)).toThrow(/nombre/);
    },
  );

  it('[ERROR] refuses a playlist beyond the limit, but lets one be replaced', () => {
    useManager(playing());
    for (let index = 0; index < MAX_PLAYLISTS; index += 1) {
      saveQueueAsPlaylist(context, `List ${index}`);
    }

    expect(() => saveQueueAsPlaylist(context, 'One more')).toThrow(
      /25 playlists/,
    );
    expect(saveQueueAsPlaylist(context, 'list 0').replaced).toBe(true);
  });

  it('[ERROR] does not find a playlist that is not there', async () => {
    expect(() => showPlaylist('user-1', 'Gym')).toThrow(NotFoundError);
    expect(() => removePlaylist('user-1', 'Gym')).toThrow(NotFoundError);
    await expect(loadPlaylist(context, 'Gym')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] saves what plays and what waits, then shows, lists and deletes it', () => {
    useManager(playing(2));

    const saved = saveQueueAsPlaylist(context, '  My   mix ');

    expect(saved).toEqual({ name: 'My mix', songs: 3, replaced: false });
    expect(
      showPlaylist('user-1', 'my mix').tracks.map(song => song.title),
    ).toEqual(['Now', 'Next 0', 'Next 1']);
    expect(listPlaylists('user-1')).toEqual([
      { id: expect.any(Number) as unknown, name: 'My mix', trackCount: 3 },
    ]);
    expect(removePlaylist('user-1', ' MY MIX ')).toBe('My mix');
    expect(listPlaylists('user-1')).toEqual([]);
  });

  it('[SUCCESS] plays a saved playlist', async () => {
    useManager(playing(1));
    saveQueueAsPlaylist(context, 'Mix');
    vi.mocked(playSaved).mockResolvedValue({
      kind: PlayKind.Playlist,
      first: { title: 'Now' } as never,
      added: 2,
      playlistName: 'Mix',
      totalDurationMs: 0,
      queuePosition: 0,
    });

    const result = await loadPlaylist(context, 'mix');

    expect(playSaved).toHaveBeenCalledWith(context, 'Mix', [
      { title: 'Now', author: 'Artist', duration: 180_000, uri: 'https://now' },
      expect.objectContaining({ title: 'Next 0' }) as unknown,
    ]);
    expect(result.name).toBe('Mix');
  });

  it('[SUCCESS] suggests the playlists that contain what was typed', () => {
    useManager(playing());
    saveQueueAsPlaylist(context, 'Gym');
    saveQueueAsPlaylist(context, 'Road trip');

    expect(playlistNames('user-1', 'GY')).toEqual(['Gym']);
    expect(playlistNames('user-1', '')).toEqual(['Gym', 'Road trip']);
  });
});
