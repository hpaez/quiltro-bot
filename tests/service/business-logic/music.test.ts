import type { Track } from 'lavalink-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applySponsorBlock,
  cancelIdleLeave,
  cycleLoopMode,
  getNowPlaying,
  getQueue,
  isAllowedLink,
  leaveVoice,
  pauseMusic,
  playMusic,
  playSaved,
  QUEUE_PAGE_SIZE,
  removeFromQueue,
  resumeMusic,
  scheduleIdleLeave,
  searchSuggestions,
  setLoopMode,
  setMusicVolume,
  shuffleQueue,
  skipMusic,
  stopMusic,
  togglePause,
  watchVoiceChannel,
  assertMayListen,
} from '../../../service/business-logic/music';
import type { MusicContext } from '../../../service/business-logic/types/music.types';
import { clearCache } from '../../../service/helper/cache';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import { logger } from '../../../service/helper/logger';
import type { FakePlayer } from '../../support/music';
import {
  asPlayer,
  makeManager,
  makePlayer,
  makeTrack,
} from '../../support/music';
import { LoopMode } from '../../../service/business-logic/types/music.types';
import { Language, useLanguage } from '../../support/i18n';

const lavalink = vi.hoisted(() => ({
  getLavalink: vi.fn(),
  peekLavalink: vi.fn(),
}));

vi.mock('../../../service/integrations/lavalink', () => ({
  DEFAULT_SEARCH_PLATFORM: 'ytsearch',
  getLavalink: lavalink.getLavalink,
  peekLavalink: lavalink.peekLavalink,
}));
const lists = vi.hoisted(() => ({
  getSpotifyCollection: vi.fn(),
  getYoutubePlaylist: vi.fn(),
  getYoutubeVideoInfo: vi.fn(),
}));

vi.mock('../../../service/integrations/spotify', () => ({
  getSpotifyCollection: lists.getSpotifyCollection,
}));
vi.mock('../../../service/integrations/youtube', () => ({
  getYoutubePlaylist: lists.getYoutubePlaylist,
  getYoutubeVideoInfo: lists.getYoutubeVideoInfo,
}));
vi.mock('../../../service/helper/config', () => ({
  config: { MUSIC_IDLE_MINUTES: 5 },
}));
const database = vi.hoisted(() => ({ saved: {} }));
vi.mock('../../../service/database', () => ({
  getGuildConfig: () => ({ all: () => database.saved }),
}));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const GUILD = 'guild-1';
const context: MusicContext = {
  guildId: GUILD,
  voiceChannelId: 'voice-1',
  textChannelId: 'text-1',
  userId: 'user-1',
};
const elsewhere: MusicContext = { ...context, voiceChannelId: 'voice-9' };
const FIVE_MINUTES = 5 * 60_000;

let player: FakePlayer;
let setup: ReturnType<typeof makeManager>;

/** A player that is playing a song, with the given songs waiting. */
function playing(waiting: Track[] = []): FakePlayer {
  const current = makeTrack({ title: 'Now' });
  const busy = makePlayer({ playing: true });
  busy.queue.current = current;
  busy.queue.tracks.push(...waiting);
  return busy;
}

/** Makes the Lavalink client know only the given player. */
function useManager(only?: FakePlayer): void {
  setup = makeManager(only ? { [GUILD]: only } : {});
  lavalink.getLavalink.mockReturnValue(setup.manager);
  lavalink.peekLavalink.mockReturnValue(setup.manager);
}

beforeEach(() => {
  database.saved = {};
  clearCache();
  player = playing();
  useManager(player);
});

afterEach(() => {
  cancelIdleLeave(GUILD);
  vi.useRealTimers();
});

useLanguage(Language.Spanish);

describe('playMusic', () => {
  it('[ERROR] asks the user to join a voice channel first', async () => {
    await expect(
      playMusic({ ...context, voiceChannelId: undefined }, 'x'),
    ).rejects.toThrow(/canal de voz/);
    expect(setup.node.search).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses to play in another channel while it is busy', async () => {
    player.voiceChannelId = 'voice-9';

    await expect(playMusic(context, 'x')).rejects.toThrow(/otro canal/);
    expect(player.destroy).not.toHaveBeenCalled();
  });

  it('[ERROR] says that YouTube blocked the bot when the source asks to sign in', async () => {
    setup.node.search.mockResolvedValue({
      loadType: 'error',
      exception: { message: "Sign in to confirm you're not a bot" },
      tracks: [],
    });

    await expect(playMusic(context, 'x')).rejects.toThrow(UpstreamError);
    await expect(playMusic(context, 'x')).rejects.toThrow(/YouTube/);
    expect(logger.warn).toHaveBeenCalled();
  });

  it.each([
    ['a reason', { message: 'Something else' }],
    ['no reason', null],
  ])(
    '[ERROR] gives a generic message when the source fails with %s',
    async (_, exception) => {
      setup.node.search.mockResolvedValue({
        loadType: 'error',
        exception,
        tracks: [],
      });

      const failure = playMusic(context, 'x');
      await expect(failure).rejects.toThrow(UpstreamError);
      await expect(failure).rejects.toThrow(/respondió con un error/);
    },
  );

  it.each([
    ['nothing', { loadType: 'empty', tracks: [] }],
    ['a search without songs', { loadType: 'search', tracks: [] }],
  ])('[ERROR] says nothing was found for %s', async (_, result) => {
    setup.node.search.mockResolvedValue(result);

    await expect(playMusic(context, 'ghost song')).rejects.toThrow(
      NotFoundError,
    );
    await expect(playMusic(context, 'ghost song')).rejects.toThrow(
      /ghost song/,
    );
  });

  it('[ERROR] fails when no music server is connected', async () => {
    setup.mocks.nodeManager.leastUsedNodes.mockReturnValue([]);

    await expect(playMusic(context, 'x')).rejects.toThrow(UpstreamError);
  });

  it('[ERROR] refuses more songs when the queue is full', async () => {
    player.queue.tracks.push(...Array.from({ length: 500 }, () => makeTrack()));
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack()],
    });

    await expect(playMusic(context, 'x')).rejects.toThrow(/cola está llena/);
    expect(player.queue.add).not.toHaveBeenCalled();
  });

  it('[SUCCESS] creates the player, joins the channel and plays the first result of a search', async () => {
    useManager();
    const created = makePlayer({ connected: false });
    setup.mocks.createPlayer.mockReturnValue(created);
    const first = makeTrack({ title: 'First' });
    setup.node.search.mockResolvedValue({
      loadType: 'search',
      tracks: [first, makeTrack({ title: 'Second' })],
    });

    const result = await playMusic(context, 'daft punk');

    expect(setup.node.search).toHaveBeenCalledWith(
      { query: 'daft punk' },
      'user-1',
    );
    expect(setup.mocks.createPlayer).toHaveBeenCalledWith({
      guildId: GUILD,
      voiceChannelId: 'voice-1',
      textChannelId: 'text-1',
      selfDeaf: true,
      volume: 100,
    });
    expect(created.connect).toHaveBeenCalledOnce();
    expect(created.queue.add).toHaveBeenCalledWith([first]);
    expect(created.play).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      kind: 'track',
      added: 1,
      queuePosition: 0,
      playlistName: undefined,
      first: { title: 'First', author: 'Artist', requesterId: 'user-1' },
    });
  });

  it('[SUCCESS] adds a whole playlist', async () => {
    const tracks = [
      makeTrack({ title: 'A', duration: 1000 }),
      makeTrack({ title: 'B', duration: 2000 }),
      makeTrack({ title: 'C', duration: 3000 }),
    ];
    setup.node.search.mockResolvedValue({
      loadType: 'playlist',
      playlist: { name: 'Mix' },
      tracks,
    });

    const result = await playMusic(
      context,
      'https://soundcloud.com/artist/sets/list',
    );

    expect(player.queue.add).toHaveBeenCalledWith(tracks);
    expect(result).toMatchObject({
      kind: 'playlist',
      added: 3,
      playlistName: 'Mix',
      totalDurationMs: 6000,
      first: { title: 'A' },
    });
  });

  it('[SUCCESS] says a playlist has no name when the source gives none', async () => {
    setup.node.search.mockResolvedValue({
      loadType: 'playlist',
      playlist: null,
      tracks: [makeTrack()],
    });

    const result = await playMusic(
      context,
      'https://soundcloud.com/artist/sets/list',
    );

    expect(result.playlistName).toBeUndefined();
  });

  it('[SUCCESS] puts the song behind the ones already waiting, without restarting the player', async () => {
    player.queue.tracks.push(makeTrack(), makeTrack());
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack({ title: 'Later' })],
    });

    const result = await playMusic(context, 'x');

    expect(result.queuePosition).toBe(3);
    expect(player.connect).not.toHaveBeenCalled();
    expect(player.play).not.toHaveBeenCalled();
  });

  it('[SUCCESS] does not start a paused player by itself', async () => {
    player.playing = false;
    player.paused = true;
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack()],
    });

    await playMusic(context, 'x');

    expect(player.play).not.toHaveBeenCalled();
  });

  it('[SUCCESS] starts the player again when it was idle', async () => {
    player.playing = false;
    player.queue.current = null;
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack()],
    });

    const result = await playMusic(context, 'x');

    expect(player.play).toHaveBeenCalledOnce();
    expect(result.queuePosition).toBe(0);
  });

  it('[SUCCESS] adds only what fits in the queue', async () => {
    player.queue.tracks.push(...Array.from({ length: 498 }, () => makeTrack()));
    setup.node.search.mockResolvedValue({
      loadType: 'playlist',
      playlist: { name: 'Huge' },
      tracks: Array.from({ length: 5 }, () => makeTrack()),
    });

    const result = await playMusic(context, 'x');

    expect(result.added).toBe(2);
  });

  it('[SUCCESS] moves an idle player to the channel of the user', async () => {
    player.voiceChannelId = 'voice-9';
    player.playing = false;
    player.queue.current = null;
    const moved = makePlayer({ connected: false });
    setup.mocks.createPlayer.mockReturnValue(moved);
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack()],
    });

    await playMusic(context, 'x');

    expect(player.destroy).toHaveBeenCalledWith(expect.any(String));
    expect(moved.connect).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] writes in the channel where the command was used', async () => {
    player.textChannelId = 'old-text';
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack()],
    });

    await playMusic(context, 'x');

    expect(player.textChannelId).toBe('text-1');
  });

  it('[SUCCESS] stops the countdown to leave when something is played', async () => {
    vi.useFakeTimers();
    scheduleIdleLeave(GUILD);
    setup.node.search.mockResolvedValue({
      loadType: 'track',
      tracks: [makeTrack()],
    });

    await playMusic(context, 'x');
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES * 2);

    expect(player.destroy).not.toHaveBeenCalled();
  });
});

describe('playMusic with links that the bot reads by itself', () => {
  const PLAYLIST_ID = '37i9dQZF1DWWOaP4H0w5b0';
  const ALBUM_ID = '4LH4d3cOWNNsVw41Gqt2kv';
  const VIDEO_ID = 'dQw4w9WgXcQ';
  const sourceError = {
    loadType: 'error',
    exception: { message: 'This video requires login.' },
    tracks: [],
  };

  /** A song as the embedded player of Spotify lists it. */
  const spotifySong = (title: string, durationMs?: number) => ({
    title,
    artist: 'Slayer',
    durationMs,
    url: `https://open.spotify.com/track/${title}`,
  });

  beforeEach(() => {
    lists.getSpotifyCollection.mockReset();
    lists.getYoutubePlaylist.mockReset();
    lists.getYoutubeVideoInfo.mockReset();
  });

  it('[ERROR] says a Spotify list without songs has nothing to play', async () => {
    lists.getSpotifyCollection.mockResolvedValue({ name: 'Empty', tracks: [] });

    await expect(
      playMusic(context, `https://open.spotify.com/playlist/${PLAYLIST_ID}`),
    ).rejects.toThrow(/no tiene canciones/);
    expect(player.queue.add).not.toHaveBeenCalled();
  });

  it('[ERROR] passes on the failure of Spotify without asking Lavalink', async () => {
    lists.getSpotifyCollection.mockRejectedValue(new UpstreamError('down'));

    await expect(
      playMusic(context, `https://open.spotify.com/album/${ALBUM_ID}`),
    ).rejects.toThrow(UpstreamError);
    expect(setup.node.search).not.toHaveBeenCalled();
  });

  it('[ERROR] says YouTube blocked the bot when the search of a video fails too', async () => {
    setup.node.search.mockResolvedValueOnce(sourceError).mockResolvedValueOnce({
      loadType: 'error',
      exception: { message: "Sign in to confirm you're not a bot" },
      tracks: [],
    });
    lists.getYoutubeVideoInfo.mockResolvedValue({
      title: 'Never Gonna Give You Up',
      channel: 'Rick Astley',
    });

    await expect(
      playMusic(context, `https://youtu.be/${VIDEO_ID}`),
    ).rejects.toThrow(/YouTube me bloqueó/);
  });

  it('[ERROR] gives a generic message when the search of a video fails without a reason', async () => {
    setup.node.search.mockResolvedValueOnce(sourceError).mockResolvedValueOnce({
      loadType: 'error',
      exception: null,
      tracks: [],
    });
    lists.getYoutubeVideoInfo.mockResolvedValue({
      title: 'Never Gonna Give You Up',
      channel: undefined,
    });

    await expect(
      playMusic(context, `https://youtu.be/${VIDEO_ID}`),
    ).rejects.toThrow(/respondió con un error/);
  });

  it('[ERROR] says the video was not found when its title finds nothing', async () => {
    setup.node.search
      .mockResolvedValueOnce(sourceError)
      .mockResolvedValueOnce({ loadType: 'search', tracks: [] });
    lists.getYoutubeVideoInfo.mockResolvedValue({
      title: 'Never Gonna Give You Up',
      channel: 'Rick Astley',
    });

    await expect(
      playMusic(context, `https://www.youtube.com/watch?v=${VIDEO_ID}`),
    ).rejects.toThrow(/No encontré «Never Gonna Give You Up» en YouTube/);
  });

  it.each([
    'http://169.254.169.254/latest/meta-data/',
    'http://localhost:2333/version',
    'https://example.test/song.mp3',
    'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ',
  ])('[ERROR] refuses to play the link %s', async link => {
    await expect(playMusic(context, link)).rejects.toThrow(
      /Solo puedo reproducir links/,
    );
    expect(setup.node.search).not.toHaveBeenCalled();
  });

  it('[ERROR] only searches by title the links of YouTube videos', async () => {
    setup.node.search.mockResolvedValue({
      loadType: 'error',
      exception: { message: 'Unknown file format' },
      tracks: [],
    });

    await expect(
      playMusic(context, 'https://soundcloud.com/artist/song'),
    ).rejects.toThrow(/respondió con un error/);
    expect(lists.getYoutubeVideoInfo).not.toHaveBeenCalled();
  });

  it.each([
    ['a Spotify song', 'https://open.spotify.com/track/4fiOTntQKr24p07FvQDHZE'],
    [
      'a Spotify list with a broken id',
      'https://open.spotify.com/playlist/abc',
    ],
    ['a Spotify page that is no list', 'https://open.spotify.com/artist/x'],
    [
      'a YouTube playlist page without a list',
      'https://www.youtube.com/playlist',
    ],
    ['a YouTube video page without a video', 'https://www.youtube.com/watch'],
    ['a YouTube channel', 'https://www.youtube.com/@Musicadders'],
    ['a short link without an id', 'https://youtu.be/'],
  ])('[SUCCESS] hands %s to Lavalink', async (_, link) => {
    const song = makeTrack();
    setup.node.search.mockResolvedValue({ loadType: 'track', tracks: [song] });

    await playMusic(context, link);

    expect(setup.node.search).toHaveBeenCalledWith({ query: link }, 'user-1');
    expect(lists.getSpotifyCollection).not.toHaveBeenCalled();
    expect(lists.getYoutubePlaylist).not.toHaveBeenCalled();
  });

  it('[SUCCESS] adds the songs of a Spotify playlist with their Spotify links, searched when their turn comes', async () => {
    lists.getSpotifyCollection.mockResolvedValue({
      name: 'Metal Essentials',
      tracks: [spotifySong('Raining Blood', 255_000), spotifySong('Angel')],
    });

    const result = await playMusic(
      context,
      `https://open.spotify.com/playlist/${PLAYLIST_ID}?si=abc`,
    );

    expect(lists.getSpotifyCollection).toHaveBeenCalledWith(
      'playlist',
      PLAYLIST_ID,
    );
    expect(setup.node.search).not.toHaveBeenCalled();
    expect(setup.mocks.utils.buildUnresolvedTrack).toHaveBeenCalledWith(
      {
        title: 'Raining Blood',
        author: 'Slayer',
        duration: 255_000,
        uri: 'https://open.spotify.com/track/Raining Blood',
      },
      'user-1',
    );
    expect(player.queue.add).toHaveBeenCalledOnce();
    expect(player.queue.tracks).toHaveLength(2);
    expect(result).toMatchObject({
      kind: 'playlist',
      added: 2,
      playlistName: 'Metal Essentials',
      totalDurationMs: 255_000,
      truncated: false,
      first: {
        title: 'Raining Blood',
        author: 'Slayer',
        requesterId: 'user-1',
      },
    });
  });

  it.each([
    [
      'album',
      `https://open.spotify.com/intl-es/album/${ALBUM_ID}`,
      'Álbum de Spotify',
    ],
    [
      'playlist',
      `https://open.spotify.com/playlist/${PLAYLIST_ID}`,
      'Playlist de Spotify',
    ],
  ])(
    '[SUCCESS] names a Spotify %s that has no name',
    async (kind, link, name) => {
      lists.getSpotifyCollection.mockResolvedValue({
        name: undefined,
        tracks: [spotifySong('Time')],
      });

      const result = await playMusic(context, link);

      expect(lists.getSpotifyCollection).toHaveBeenCalledWith(
        kind,
        expect.any(String),
      );
      expect(result.playlistName).toBe(name);
    },
  );

  it('[SUCCESS] warns that a list of 100 songs may be cut', async () => {
    lists.getSpotifyCollection.mockResolvedValue({
      name: 'Huge',
      tracks: Array.from({ length: 100 }, (_, index) =>
        spotifySong(`S${index}`),
      ),
    });

    const result = await playMusic(
      context,
      `https://open.spotify.com/playlist/${PLAYLIST_ID}`,
    );

    expect(result).toMatchObject({ added: 100, truncated: true });
  });

  it.each([
    [
      'www.youtube.com',
      'https://www.youtube.com/playlist?list=PLViQmDLtoN0DdS63mEpW4w80mSYheuMMS&si=x',
    ],
    [
      'music.youtube.com',
      'https://music.youtube.com/playlist?list=PLViQmDLtoN0DdS63mEpW4w80mSYheuMMS',
    ],
  ])(
    '[SUCCESS] adds the videos of a YouTube playlist from %s, without their link',
    async (_, link) => {
      lists.getYoutubePlaylist.mockResolvedValue({
        name: 'Reggae Cypher',
        videos: [
          {
            id: 'bMipbYswx1o',
            title: 'Cypher V1',
            channel: 'MusicAdders',
            durationMs: 294_000,
          },
        ],
      });

      const result = await playMusic(context, link);

      expect(lists.getYoutubePlaylist).toHaveBeenCalledWith(
        'PLViQmDLtoN0DdS63mEpW4w80mSYheuMMS',
      );
      expect(setup.node.search).not.toHaveBeenCalled();
      expect(setup.mocks.utils.buildUnresolvedTrack).toHaveBeenCalledWith(
        {
          title: 'Cypher V1',
          author: 'MusicAdders',
          duration: 294_000,
          artworkUrl: 'https://i.ytimg.com/vi/bMipbYswx1o/hqdefault.jpg',
        },
        'user-1',
      );
      expect(result).toMatchObject({
        kind: 'playlist',
        added: 1,
        playlistName: 'Reggae Cypher',
        totalDurationMs: 294_000,
      });
    },
  );

  it('[SUCCESS] names a YouTube playlist that has no name', async () => {
    lists.getYoutubePlaylist.mockResolvedValue({
      name: undefined,
      videos: [
        {
          id: 'bMipbYswx1o',
          title: 'Cypher V1',
          channel: undefined,
          durationMs: undefined,
        },
      ],
    });

    const result = await playMusic(
      context,
      'https://m.youtube.com/playlist?list=PLViQmDLtoN0DdS63mEpW4w80mSYheuMMS',
    );

    expect(result.playlistName).toBe('Playlist de YouTube');
    expect(result.first.author).toBe('Desconocido');
  });

  it.each([
    ['a watch link', `https://www.youtube.com/watch?v=${VIDEO_ID}&list=RDx`],
    ['a short link', `https://youtu.be/${VIDEO_ID}?si=x`],
    ['a Shorts link', `https://www.youtube.com/shorts/${VIDEO_ID}`],
  ])(
    '[SUCCESS] plays %s that Lavalink cannot load by searching its title, preferring the same video',
    async (_, link) => {
      const other = makeTrack({ identifier: 'other', title: 'Cover' });
      const same = makeTrack({ identifier: VIDEO_ID, title: 'Original' });
      setup.node.search
        .mockResolvedValueOnce(sourceError)
        .mockResolvedValueOnce({ loadType: 'search', tracks: [other, same] });
      lists.getYoutubeVideoInfo.mockResolvedValue({
        title: 'Never Gonna Give You Up',
        channel: 'Rick Astley',
      });

      const result = await playMusic(context, link);

      expect(lists.getYoutubeVideoInfo).toHaveBeenCalledWith(VIDEO_ID);
      expect(setup.node.search).toHaveBeenLastCalledWith(
        { query: 'Never Gonna Give You Up', source: 'ytsearch' },
        'user-1',
      );
      expect(player.queue.add).toHaveBeenCalledWith([same]);
      expect(result).toMatchObject({
        kind: 'track',
        added: 1,
        first: { title: 'Original' },
      });
    },
  );

  it('[SUCCESS] plays the first result when the same video is not among them', async () => {
    const first = makeTrack({ identifier: 'other', title: 'Lyrics video' });
    setup.node.search
      .mockResolvedValueOnce(sourceError)
      .mockResolvedValueOnce({ loadType: 'search', tracks: [first] });
    lists.getYoutubeVideoInfo.mockResolvedValue({
      title: 'Never Gonna Give You Up',
      channel: 'Rick Astley',
    });

    await playMusic(context, `https://youtu.be/${VIDEO_ID}`);

    expect(player.queue.add).toHaveBeenCalledWith([first]);
  });
});

describe('getNowPlaying', () => {
  it('[ERROR] says nothing plays when there is no player', () => {
    useManager();

    expect(() => getNowPlaying(GUILD)).toThrow(UserError);
    expect(() => getNowPlaying(GUILD)).toThrow(/nada/);
  });

  it('[ERROR] says nothing plays when the player has no song', () => {
    player.queue.current = null;

    expect(() => getNowPlaying(GUILD)).toThrow(/nada/);
  });

  it('[SUCCESS] describes the song and the player', () => {
    player.queue.current = makeTrack({ title: 'Now', requester: 'user-7' });
    player.queue.tracks.push(makeTrack(), makeTrack());
    player.paused = true;
    player.repeatMode = 'queue';
    player.volume = 80;

    expect(getNowPlaying(GUILD)).toEqual({
      track: {
        title: 'Now',
        author: 'Artist',
        url: 'https://youtu.be/id',
        durationMs: 180_000,
        artworkUrl: 'https://img.test/a.jpg',
        isStream: false,
        requesterId: 'user-7',
      },
      positionMs: 60_000,
      paused: true,
      volume: 80,
      loop: 'queue',
      upNext: 2,
    });
  });

  it('[SUCCESS] fills in what the source does not say', () => {
    player.queue.current = makeTrack({
      author: undefined,
      duration: undefined,
      artworkUrl: null,
      isStream: undefined,
      requester: { id: 'not-a-text' },
    });

    expect(getNowPlaying(GUILD).track).toEqual({
      title: 'Song',
      author: 'Desconocido',
      url: 'https://youtu.be/id',
      durationMs: 0,
      artworkUrl: undefined,
      isStream: false,
      requesterId: undefined,
    });
  });
});

describe('getQueue', () => {
  const waiting = (count: number): Track[] =>
    Array.from({ length: count }, (_, index) =>
      makeTrack({ title: `Song ${index + 1}` }),
    );

  it('[ERROR] says nothing plays when there is no player', () => {
    useManager();

    expect(() => getQueue(GUILD)).toThrow(/nada/);
  });

  it('[ERROR] says nothing plays when the player has no song', () => {
    player.queue.current = null;

    expect(() => getQueue(GUILD)).toThrow(/nada/);
  });

  it('[SUCCESS] shows the first page with the place of each song', () => {
    player.queue.tracks.push(...waiting(25));
    player.queue.utils.totalDuration.mockReturnValue(99_000);
    player.repeatMode = 'track';

    const page = getQueue(GUILD);

    expect(page).toMatchObject({
      page: 1,
      pages: 3,
      total: 25,
      totalDurationMs: 99_000,
      loop: 'track',
      current: { title: 'Now' },
    });
    expect(page.tracks).toHaveLength(QUEUE_PAGE_SIZE);
    expect(page.tracks[0]).toMatchObject({
      position: 1,
      track: { title: 'Song 1' },
    });
  });

  it('[SUCCESS] shows a later page', () => {
    player.queue.tracks.push(...waiting(25));

    const page = getQueue(GUILD, 3);

    expect(page.tracks.map(entry => entry.position)).toEqual([
      21, 22, 23, 24, 25,
    ]);
  });

  it.each([
    [99, 3],
    [0, 1],
    [-4, 1],
  ])(
    '[SUCCESS] page %i becomes page %i, the nearest that exists',
    (asked, shown) => {
      player.queue.tracks.push(...waiting(25));

      expect(getQueue(GUILD, asked).page).toBe(shown);
    },
  );

  it('[SUCCESS] has one empty page when nothing is waiting', () => {
    const page = getQueue(GUILD);

    expect(page).toMatchObject({ page: 1, pages: 1, total: 0, tracks: [] });
  });
});

describe('assertMayListen', () => {
  it.each([
    ['has no access to the channel', () => false],
    ['cannot be checked', undefined],
  ])('[ERROR] refuses a user whose access %s', (_, canListenIn) => {
    useManager(playing());

    expect(() => assertMayListen({ ...elsewhere, canListenIn })).toThrow(
      UserError,
    );
  });

  it('[SUCCESS] lets whoever is in the channel of the bot', () => {
    useManager(playing());

    expect(() => assertMayListen(context)).not.toThrow();
  });

  it('[SUCCESS] lets whoever can join the channel of the bot', () => {
    useManager(playing());
    const canListenIn = vi.fn(() => true);

    expect(() => assertMayListen({ ...elsewhere, canListenIn })).not.toThrow();
    expect(canListenIn).toHaveBeenCalledWith('voice-1');
  });

  it('[SUCCESS] has nothing to hide without a player', () => {
    useManager();

    expect(() => assertMayListen(elsewhere)).not.toThrow();
  });
});

describe('who can control the music', () => {
  const actions: [string, (who: MusicContext) => Promise<unknown>][] = [
    ['pauseMusic', who => pauseMusic(who)],
    ['resumeMusic', who => resumeMusic(who)],
    ['togglePause', who => togglePause(who)],
    ['skipMusic', who => skipMusic(who)],
    ['stopMusic', who => stopMusic(who)],
    ['setMusicVolume', who => setMusicVolume(who, 30)],
    ['setLoopMode', who => setLoopMode(who, LoopMode.Off)],
    ['cycleLoopMode', who => cycleLoopMode(who)],
    ['shuffleQueue', who => shuffleQueue(who)],
    ['removeFromQueue', who => removeFromQueue(who, 1)],
    ['leaveVoice', who => leaveVoice(who)],
  ];

  it.each(actions)(
    '[ERROR] %s says nothing plays when there is no player',
    async (_, act) => {
      useManager();

      await expect(act(context)).rejects.toThrow(/nada/);
    },
  );

  it.each(actions)(
    '[ERROR] %s refuses someone who is not in the voice channel',
    async (_, act) => {
      await expect(act(elsewhere)).rejects.toThrow(/mi canal de voz/);
      await expect(
        act({ ...context, voiceChannelId: undefined }),
      ).rejects.toThrow(UserError);
    },
  );
});

describe('pauseMusic and resumeMusic', () => {
  it('[ERROR] says it is already paused', async () => {
    player.paused = true;

    await expect(pauseMusic(context)).rejects.toThrow(/Ya está en pausa/);
    expect(player.pause).not.toHaveBeenCalled();
  });

  it('[ERROR] says it is already playing', async () => {
    await expect(resumeMusic(context)).rejects.toThrow(/Ya está sonando/);
    expect(player.resume).not.toHaveBeenCalled();
  });

  it.each([
    ['pauseMusic', pauseMusic],
    ['resumeMusic', resumeMusic],
    ['togglePause', togglePause],
  ])(
    '[ERROR] %s says nothing plays after /stop left the player empty',
    async (_, act) => {
      player.queue.current = null;
      player.playing = false;

      await expect(act(context)).rejects.toThrow(/No estoy reproduciendo nada/);
      expect(player.pause).not.toHaveBeenCalled();
      expect(player.resume).not.toHaveBeenCalled();
    },
  );

  it('[SUCCESS] pauses', async () => {
    await pauseMusic(context);

    expect(player.pause).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] resumes', async () => {
    player.paused = true;

    await resumeMusic(context);

    expect(player.resume).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] the button pauses what plays and resumes what is paused', async () => {
    await togglePause(context);
    expect(player.pause).toHaveBeenCalledOnce();

    player.paused = true;
    await togglePause(context);
    expect(player.resume).toHaveBeenCalledOnce();
  });
});

describe('skipMusic', () => {
  it('[ERROR] says nothing plays when the player has no song', async () => {
    player.queue.current = null;

    await expect(skipMusic(context)).rejects.toThrow(/nada/);
  });

  it('[SUCCESS] jumps to the next song', async () => {
    player.queue.tracks.push(makeTrack({ title: 'Next' }));

    const result = await skipMusic(context);

    expect(player.skip).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      skipped: { title: 'Now' },
      next: { title: 'Next' },
    });
  });

  it('[SUCCESS] stops on the last song and leaves after a while', async () => {
    vi.useFakeTimers();

    const result = await skipMusic(context);

    expect(player.skip).not.toHaveBeenCalled();
    expect(player.stopPlaying).toHaveBeenCalledWith(true, false);
    expect(result).toMatchObject({
      skipped: { title: 'Now' },
      next: undefined,
    });

    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);
    expect(player.destroy).toHaveBeenCalledOnce();
  });
});

describe('stopMusic', () => {
  it('[SUCCESS] stops, clears the queue and leaves after a while', async () => {
    vi.useFakeTimers();

    await stopMusic(context);

    expect(player.stopPlaying).toHaveBeenCalledWith(true, false);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);
    expect(player.destroy).toHaveBeenCalledOnce();
  });
});

describe('volume and repeat', () => {
  it('[SUCCESS] sets the volume', async () => {
    await setMusicVolume(context, 30);

    expect(player.setVolume).toHaveBeenCalledWith(30);
  });

  it('[SUCCESS] sets the repeat mode', async () => {
    await setLoopMode(context, LoopMode.Queue);

    expect(player.setRepeatMode).toHaveBeenCalledWith('queue');
  });

  it.each([
    ['off', 'track'],
    ['track', 'queue'],
    ['queue', 'off'],
  ] as const)('[SUCCESS] the button goes from %s to %s', async (from, to) => {
    player.repeatMode = from;

    await expect(cycleLoopMode(context)).resolves.toBe(to);
    expect(player.setRepeatMode).toHaveBeenCalledWith(to);
  });
});

describe('shuffleQueue', () => {
  it('[ERROR] needs two songs to shuffle', async () => {
    player.queue.tracks.push(makeTrack());

    await expect(shuffleQueue(context)).rejects.toThrow(/al menos dos/);
    expect(player.queue.shuffle).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shuffles and tells how many songs', async () => {
    player.queue.tracks.push(makeTrack(), makeTrack(), makeTrack());

    await expect(shuffleQueue(context)).resolves.toBe(3);
  });
});

describe('removeFromQueue', () => {
  it('[ERROR] says there is no song at that place', async () => {
    player.queue.tracks.push(makeTrack());

    await expect(removeFromQueue(context, 2)).rejects.toThrow(/posición 2/);
    await expect(removeFromQueue(context, 0)).rejects.toThrow(UserError);
    expect(player.queue.splice).not.toHaveBeenCalled();
  });

  it('[SUCCESS] takes the song out and returns it', async () => {
    player.queue.tracks.push(
      makeTrack({ title: 'One' }),
      makeTrack({ title: 'Two' }),
    );

    const removed = await removeFromQueue(context, 2);

    expect(player.queue.splice).toHaveBeenCalledWith(1, 1);
    expect(removed.title).toBe('Two');
  });
});

describe('leaveVoice', () => {
  it('[SUCCESS] destroys the player', async () => {
    await leaveVoice(context);

    expect(player.destroy).toHaveBeenCalledOnce();
  });
});

describe('leaving when nobody is there', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('[ERROR] logs it when leaving fails', async () => {
    player.destroy.mockRejectedValue(new Error('gone'));

    scheduleIdleLeave(GUILD);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining(GUILD) as unknown,
      expect.any(Error) as unknown,
    );
  });

  it('[ERROR] does nothing when the player is already gone', async () => {
    scheduleIdleLeave(GUILD);
    useManager();

    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('[ERROR] does nothing when music is not configured any more', async () => {
    scheduleIdleLeave(GUILD);
    lavalink.peekLavalink.mockReturnValue(undefined);

    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).not.toHaveBeenCalled();
  });

  it('[SUCCESS] leaves after the idle time', async () => {
    scheduleIdleLeave(GUILD);

    await vi.advanceTimersByTimeAsync(FIVE_MINUTES - 1);
    expect(player.destroy).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(player.destroy).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] asking twice does not restart the wait', async () => {
    scheduleIdleLeave(GUILD);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES - 1000);
    scheduleIdleLeave(GUILD);

    await vi.advanceTimersByTimeAsync(1000);

    expect(player.destroy).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] stays when the wait is cancelled', async () => {
    scheduleIdleLeave(GUILD);
    cancelIdleLeave(GUILD);

    await vi.advanceTimersByTimeAsync(FIVE_MINUTES * 2);

    expect(player.destroy).not.toHaveBeenCalled();
  });
});

describe('watchVoiceChannel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('[ERROR] ignores servers where the bot is not playing', async () => {
    useManager();

    watchVoiceChannel(GUILD, 'voice-1', 0);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).not.toHaveBeenCalled();
  });

  it('[ERROR] ignores other channels of the server', async () => {
    watchVoiceChannel(GUILD, 'voice-9', 0);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).not.toHaveBeenCalled();
  });

  it('[ERROR] ignores everything when music is not configured', async () => {
    lavalink.peekLavalink.mockReturnValue(undefined);

    watchVoiceChannel(GUILD, 'voice-1', 0);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).not.toHaveBeenCalled();
  });

  it('[SUCCESS] leaves when the channel is left without people', async () => {
    watchVoiceChannel(GUILD, 'voice-1', 0);

    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] stays when somebody comes back in time', async () => {
    watchVoiceChannel(GUILD, 'voice-1', 0);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES - 1000);

    watchVoiceChannel(GUILD, 'voice-1', 1);
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES);

    expect(player.destroy).not.toHaveBeenCalled();
  });
});

describe('searchSuggestions', () => {
  const found = (...titles: string[]) => ({
    loadType: 'search',
    tracks: titles.map(title =>
      makeTrack({ title, uri: `https://y.test/${title}` }),
    ),
  });

  it.each(['', ' ', 'a'])('[ERROR] suggests nothing for "%s"', async text => {
    await expect(searchSuggestions(text, 'user-1')).resolves.toEqual([]);
    expect(setup.node.search).not.toHaveBeenCalled();
  });

  it('[ERROR] does not suggest a link that Discord would cut', async () => {
    const link = `https://soundcloud.com/${'a'.repeat(100)}`;

    await expect(searchSuggestions(link, 'user-1')).resolves.toEqual([]);
  });

  it('[ERROR] does not suggest a link that cannot be played', async () => {
    await expect(
      searchSuggestions('http://169.254.169.254/', 'user-1'),
    ).resolves.toEqual([]);
  });

  it('[ERROR] suggests nothing when music is not configured', async () => {
    lavalink.peekLavalink.mockReturnValue(undefined);

    await expect(searchSuggestions('daft punk', 'user-1')).resolves.toEqual([]);
  });

  it('[ERROR] suggests nothing while no music server is connected', async () => {
    setup.mocks.useable = false;

    await expect(searchSuggestions('daft punk', 'user-1')).resolves.toEqual([]);
    expect(setup.node.search).not.toHaveBeenCalled();
  });

  it('[ERROR] suggests nothing, and logs it, when the search fails', async () => {
    setup.node.search.mockRejectedValue(new Error('timeout'));

    await expect(searchSuggestions('daft punk', 'user-1')).resolves.toEqual([]);
    expect(logger.warn).toHaveBeenCalledWith(
      'Could not suggest songs',
      expect.any(Error) as unknown,
    );
  });

  it('[SUCCESS] offers a link as it is', async () => {
    await expect(
      searchSuggestions('https://youtu.be/abc', 'user-1'),
    ).resolves.toEqual([
      { name: 'https://youtu.be/abc', value: 'https://youtu.be/abc' },
    ]);
    expect(setup.node.search).not.toHaveBeenCalled();
  });

  it('[SUCCESS] offers the results with the link of each song', async () => {
    setup.node.search.mockResolvedValue(found('One', 'Two'));

    const suggestions = await searchSuggestions(' daft punk ', 'user-1');

    expect(setup.node.search).toHaveBeenCalledWith(
      { query: 'daft punk', source: 'ytsearch' },
      'user-1',
    );
    expect(suggestions).toEqual([
      { name: 'One — Artist', value: 'https://y.test/One' },
      { name: 'Two — Artist', value: 'https://y.test/Two' },
    ]);
  });

  it('[SUCCESS] offers the title when the link does not fit, and cuts long names', async () => {
    setup.node.search.mockResolvedValue({
      loadType: 'search',
      tracks: [
        makeTrack({
          title: 'T'.repeat(150),
          uri: `https://y.test/${'a'.repeat(120)}`,
        }),
        makeTrack({ title: 'No link', uri: undefined }),
      ],
    });

    const [long, none] = await searchSuggestions('daft punk', 'user-1');

    expect(long?.name.length).toBeLessThanOrEqual(100);
    expect(long?.value.length).toBeLessThanOrEqual(100);
    expect(long?.value).not.toContain('https://');
    expect(none?.value).toBe('No link Artist');
  });

  it('[SUCCESS] offers at most ten results', async () => {
    setup.node.search.mockResolvedValue(
      found(...Array.from({ length: 15 }, (_, index) => `S${index}`)),
    );

    await expect(searchSuggestions('many', 'user-1')).resolves.toHaveLength(10);
  });

  it('[SUCCESS] asks Lavalink once for the same text', async () => {
    setup.node.search.mockResolvedValue(found('One'));

    await searchSuggestions('Daft Punk', 'user-1');
    await searchSuggestions('daft  punk', 'user-2');
    await searchSuggestions('DÁFT punk', 'user-3');

    expect(setup.node.search).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] casts every result to the type tests expect', () => {
    expect(asPlayer(player)).toBe(player);
  });
});

describe('the DJ role', () => {
  beforeEach(() => {
    database.saved = { 'music.dj_role': 'dj-1' };
  });

  it('[ERROR] keeps the controls for the DJs when two people listen', async () => {
    await expect(pauseMusic({ ...context, listeners: 2 })).rejects.toThrow(
      /<@&dj-1>/,
    );
    expect(player.pause).not.toHaveBeenCalled();
  });

  it('[SUCCESS] lets a DJ control the music', async () => {
    await pauseMusic({ ...context, listeners: 2, roleIds: ['dj-1'] });

    expect(player.pause).toHaveBeenCalledOnce();
  });
});

describe('skipping with votes', () => {
  beforeEach(() => {
    database.saved = { 'music.vote_skip': '1' };
    player.queue.tracks.push(makeTrack({ title: 'Next' }));
  });

  it('[SUCCESS] counts the vote and keeps playing until there are enough', async () => {
    player.queue.current = makeTrack({ title: 'Now', requester: 'someone' });

    const result = await skipMusic({ ...context, listeners: 4 });

    expect(player.skip).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      skipped: { title: 'Now' },
      next: undefined,
      vote: { votes: 1, needed: 3 },
    });
  });

  it('[SUCCESS] skips when whoever asked for the song skips it', async () => {
    player.queue.current = makeTrack({ title: 'Mine', requester: 'user-1' });

    const result = await skipMusic({ ...context, listeners: 4 });

    expect(player.skip).toHaveBeenCalledOnce();
    expect(result.vote).toBeUndefined();
  });
});

describe('applySponsorBlock', () => {
  it('[ERROR] only logs it when the plugin is not in Lavalink', async () => {
    database.saved = { 'music.sponsorblock': '1' };
    player.setSponsorBlock.mockRejectedValue(new Error('no plugin'));

    await expect(applySponsorBlock(asPlayer(player))).resolves.toBeUndefined();

    expect(logger.warn).toHaveBeenCalled();
  });

  it('[SUCCESS] does nothing when the server did not turn it on', async () => {
    await applySponsorBlock(asPlayer(player));

    expect(player.setSponsorBlock).not.toHaveBeenCalled();
  });

  it('[SUCCESS] skips the parts that are not music', async () => {
    database.saved = { 'music.sponsorblock': '1' };

    await applySponsorBlock(asPlayer(player));

    expect(player.setSponsorBlock).toHaveBeenCalledWith(
      expect.arrayContaining(['sponsor', 'selfpromo']),
    );
  });
});

describe('playSaved', () => {
  it('[ERROR] says a playlist without songs cannot be played', async () => {
    await expect(playSaved(context, 'Gym', [])).rejects.toThrow(NotFoundError);
  });

  it('[SUCCESS] queues the songs of a saved playlist', async () => {
    const result = await playSaved(context, 'Gym', [
      { title: 'One', author: 'A', duration: 1000, uri: undefined },
      { title: 'Two', author: 'B', duration: 1000, uri: undefined },
    ]);

    expect(result).toMatchObject({
      kind: 'playlist',
      playlistName: 'Gym',
      added: 2,
    });
  });
});

describe('isAllowedLink', () => {
  it.each(['https://exa mple', 'http://'])(
    '[ERROR] refuses %s, which is not a valid address',
    link => {
      expect(isAllowedLink(link)).toBe(false);
    },
  );

  it.each([
    'https://soundcloud.com/artist/song',
    'https://on.soundcloud.com/abc',
    'https://artist.bandcamp.com/track/song',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
  ])('[SUCCESS] accepts the link %s', link => {
    expect(isAllowedLink(link)).toBe(true);
  });
});
